/* text-match-cut: pattern.js (classic script, no libraries).
 *
 *   TextMatchCut.init(section, options)  -> controller { refresh(), destroy() }
 *   TextMatchCut.reshaper(el, { from, to, stagger, dur, lead }) -> Reshaper
 *   TextMatchCut.swapLabel(el, text)      -> Promise (a label turns into a new label)
 *   TextMatchCut.findCounter(computedStyle, char) -> counter box in em (or null)
 *
 * Markup (classes, never the data-* markers):
 *   .tmc > .tmc-stage > .tmc-photo > img (+ img.tmc-photo-b, the second scene)
 *                     > .tmc-open    (.tmc-word[data-from][data-to][data-window])
 *                     > .tmc-caption (.tmc-cap-title[data-from][data-to], two .tmc-cap-set of .tmc-cap-line > span)
 *                     > .tmc-close   (.tmc-time[data-to][data-window])
 * data-window lists glyph indexes whose counters are windows ("0 4"); the first is the one the camera flies through.
 * In a text, "|" is a line break that only shows on narrow screens.
 *
 * The reshape: letters are paired in reading order (shared letters first). A changing letter turns
 * edge-on where it stands and the new one turns in where it lands; a shared letter glides and scales
 * to its new box once its path is clear. No masks, and no two glyphs ever cross.
 */
(function () {
  'use strict';

  var clamp = function (v, a, b) { return Math.min(b === undefined ? 1 : b, Math.max(a || 0, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var range = function (v, a, b) { return clamp((v - a) / (b - a)); };
  var inOutQuint = function (t) { return t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2; };
  var inOutSine = function (t) { return 0.5 - 0.5 * Math.cos(Math.PI * t); };
  var inOutCubic = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var outQuart = function (t) { return 1 - Math.pow(1 - t, 4); };
  var inCubic = function (t) { return t * t * t; };
  var outCubic = function (t) { return 1 - Math.pow(1 - t, 3); };
  var plain = function (s) { return String(s || '').replace(/\|/g, ''); };
  /* write a style only when it changes (no style invalidation for unchanged frames) */
  function put(el, prop, val) {
    var c = el.__tmcs || (el.__tmcs = {});
    if (c[prop] === val) return;
    c[prop] = val;
    if (prop.charAt(0) === '-') el.style.setProperty(prop, val); else el.style[prop] = val;
  }

  /* ---------- font metrics + counter detection (canvas) ---------- */
  var cv = document.createElement('canvas');
  var ctx = cv.getContext('2d', { willReadFrequently: true });
  function fontAt(cs, px) { return cs.fontStyle + ' ' + cs.fontWeight + ' ' + px + 'px ' + cs.fontFamily; }
  function metrics(cs, text) {
    ctx.font = fontAt(cs, 100);
    var m = ctx.measureText(text || 'H');
    return { asc: m.fontBoundingBoxAscent / 100, inkTop: m.actualBoundingBoxAscent / 100, inkBot: m.actualBoundingBoxDescent / 100 };
  }
  var counterCache = {};
  function findCounter(cs, ch) {
    var key = fontAt(cs, 1) + '|' + ch;
    if (key in counterCache) return counterCache[key];
    var F = 400, pad = 80, W = Math.ceil(F * 1.4) + pad * 2, H = Math.ceil(F * 1.5) + pad * 2, by = pad + F;
    cv.width = W; cv.height = H;
    ctx.font = fontAt(cs, F);
    ctx.fillStyle = '#000'; ctx.textBaseline = 'alphabetic';
    ctx.clearRect(0, 0, W, H); ctx.fillText(ch, pad, by);
    var m = ctx.measureText(ch);
    var x0 = Math.max(0, Math.floor(pad - m.actualBoundingBoxLeft)), x1 = Math.min(W - 1, Math.ceil(pad + m.actualBoundingBoxRight));
    var y0 = Math.max(0, Math.floor(by - m.actualBoundingBoxAscent)), y1 = Math.min(H - 1, Math.ceil(by + m.actualBoundingBoxDescent));
    var bw = x1 - x0 + 1, data = ctx.getImageData(x0, y0, bw, y1 - y0 + 1).data;
    var ink = function (x, y) { return data[((y - y0) * bw + (x - x0)) * 4 + 3] > 110; };
    var sx = (x0 + x1) >> 1, sy = (y0 + y1) >> 1, res = null;
    if (!ink(sx, sy)) {
      var seen = new Uint8Array(W * H), stack = [sx, sy], escaped = false;
      var fx0 = sx, fx1 = sx, fy0 = sy, fy1 = sy, rows = {};
      while (stack.length) {
        var y = stack.pop(), x = stack.pop();
        if (x <= x0 || x >= x1 || y <= y0 || y >= y1) { escaped = true; break; }
        var i = y * W + x;
        if (seen[i] || ink(x, y)) continue;
        seen[i] = 1;
        if (x < fx0) fx0 = x; if (x > fx1) fx1 = x; if (y < fy0) fy0 = y; if (y > fy1) fy1 = y;
        var r = rows[y] || (rows[y] = [x, x]); if (x < r[0]) r[0] = x; if (x > r[1]) r[1] = x;
        stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
      }
      if (!escaped) {
        var w = fx1 - fx0 + 1, h = fy1 - fy0 + 1, top = 0, bot = 0;
        while (top < h / 2 && rows[fy0 + top] && rows[fy0 + top][1] - rows[fy0 + top][0] + 1 < w * 0.97) top++;
        while (bot < h / 2 && rows[fy1 - bot] && rows[fy1 - bot][1] - rows[fy1 - bot][0] + 1 < w * 0.97) bot++;
        var rad = Math.min((top + bot) / 2, w / 2, h / 2);
        var stroke = Math.min(fx0 - x0, x1 - fx1, fy0 - y0, y1 - fy1);
        res = { x: (fx0 - pad) / F, y: (fy0 - by) / F, w: w / F, h: h / F, r: rad / F, stroke: stroke / F };
      }
    }
    counterCache[key] = res;
    return res;
  }

  /* ---------- Reshaper: one word turns into another in place ---------- */
  function fill(span, text) {
    span.textContent = '';
    String(text).split('|').forEach(function (part, i) {
      if (i) { var br = document.createElement('br'); br.className = 'tmc-br'; span.appendChild(br); }
      if (part) { var ln = document.createElement('span'); ln.className = 'tmc-ln'; ln.textContent = part; span.appendChild(ln); }
    });
  }
  function charRects(span, ox, oy) {
    var out = [], r = document.createRange(), nodes = [], w = document.createTreeWalker(span, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) nodes.push(w.currentNode);
    nodes.forEach(function (node) {
      for (var i = 0; i < node.data.length; i++) {
        if (!node.data[i].trim() || node.data[i] === '\u200b') continue;
        r.setStart(node, i); r.setEnd(node, i + 1);
        var b = r.getBoundingClientRect();
        out.push({ ch: node.data[i], x: b.left - ox, y: b.top - oy, w: b.width, h: b.height });
      }
    });
    return out;
  }
  function lcs(a, b) {
    var n = a.length, m = b.length, L = [], i, j;
    for (i = 0; i <= n; i++) { L.push(new Array(m + 1).fill(0)); }
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    var pairs = {}; i = 0; j = 0;
    while (i < n && j < m) { if (a[i] === b[j]) { pairs[j] = i; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
    return pairs;
  }
  /* reading-order pairs [fromIndex|null, toIndex|null]: shared letters anchor, the gaps between them pair up in order */
  function pairUp(a, b) {
    var anchors = lcs(a, b), out = [], pi = 0, pj = 0;
    var js = Object.keys(anchors).map(Number).sort(function (x, y) { return x - y; });
    js.push(b.length);
    js.forEach(function (j) {
      var i = j < b.length ? anchors[j] : a.length, n = Math.min(i - pi, j - pj), k;
      for (k = 0; k < n; k++) out.push([pi + k, pj + k]);
      for (k = pi + n; k < i; k++) out.push([k, null]);
      for (k = pj + n; k < j; k++) out.push([null, k]);
      if (j < b.length) { out.push([i, j]); pi = i + 1; pj = j + 1; }
    });
    return out;
  }
  function textWidth(span) {
    var r = document.createRange(); r.selectNodeContents(span);
    return r.getBoundingClientRect().width;
  }

  function Reshaper(el, o) {
    o = o || {};
    this.el = el;
    this.from = o.from || '';
    this.to = o.to != null ? o.to : el.textContent.trim();
    this.stagger = (o.stagger != null ? o.stagger : 60);
    this.dur = (o.dur != null ? o.dur : 680);
    this.lead = (o.lead != null ? o.lead : 0);
    this.turnAll = !!o.turnAll;
    this.justify = !!o.justify;   /* when the to-text breaks into lines, shorter lines are letter-spaced to the longest */   /* shared letters turn too (use when the two texts differ in colour) */
    this.mode = 'main'; this.t = 0; this.cells = []; this.total = 0;
    el.classList.add('tmc-shape');
    el.setAttribute('aria-label', o.label || plain(this.to));
    el.textContent = '';
    var mk = function (cls) { var s = document.createElement('span'); s.className = cls; s.setAttribute('aria-hidden', 'true'); return s; };
    this.mTo = mk('tmc-measure'); this.mFrom = mk('tmc-measure tmc-measure--from'); this.box = mk('tmc-glyphs');
    fill(this.mTo, this.to); fill(this.mFrom, this.from || '\u200b');
    el.append(this.mTo, this.mFrom, this.box);
  }
  Reshaper.prototype.swap = function (to) {
    this.from = plain(this.to) === plain(to) ? this.from : this.to; this.to = to;
    this.el.setAttribute('aria-label', plain(to));
    fill(this.mTo, this.to); fill(this.mFrom, this.from || '\u200b');
    this.measure();
  };
  /* The CSS size is the maximum: the to-text is shrunk to fit the width; the from-text is fitted on
     its own and is never larger than the to-text (so a long word can stay on one line on a phone). */
  Reshaper.prototype.fit = function () {
    var el = this.el; el.style.fontSize = ''; this.mFrom.style.fontSize = '';
    var avail = el.clientWidth, fs = parseFloat(getComputedStyle(el).fontSize), w = textWidth(this.mTo);
    if (w > avail && w > 0) { fs = fs * avail / w * 0.995; el.style.fontSize = fs + 'px'; }
    if (this.justify) {
      var lns = [].slice.call(this.mTo.querySelectorAll('.tmc-ln')), info = [], top = {}, maxW = 0;
      lns.forEach(function (ln) {
        ln.style.letterSpacing = '';
        var b = ln.getBoundingClientRect(); info.push(b); top[Math.round(b.top)] = 1; maxW = Math.max(maxW, b.width);
      });
      if (Object.keys(top).length > 1) lns.forEach(function (ln, i) {
        var n = ln.textContent.length; if (n < 2) return;
        var ls = Math.min((maxW - info[i].width) / (n - 1), fs * 0.12);
        if (ls > 0.5) ln.style.letterSpacing = ls.toFixed(2) + 'px';
      });
    }
    if (this.from) {
      var wf = textWidth(this.mFrom);
      if (wf > avail && wf > 0) this.mFrom.style.fontSize = (fs * avail / wf * 0.995) + 'px';
    }
  };
  Reshaper.prototype.measure = function () {
    var el = this.el, cs = getComputedStyle(el), R = el.getBoundingClientRect(), self = this;
    var fsB = parseFloat(cs.fontSize), fsA = parseFloat(getComputedStyle(this.mFrom).fontSize) || fsB;
    var a = this.from ? charRects(this.mFrom, R.left, R.top) : [], b = charRects(this.mTo, R.left, R.top);
    this.fs = fsB; this.fsA = fsA; this.asc = metrics(cs, 'H').asc * fsB;
    var pairs = pairUp(a.map(function (c) { return c.ch; }), b.map(function (c) { return c.ch; }));
    this.box.textContent = '';
    var mkG = function (ch, fs, h) {
      var g = document.createElement('span'); g.className = 'tmc-g'; g.setAttribute('data-ch', ch);
      g.style.cssText = 'font-size:' + fs + 'px;line-height:' + h + 'px';
      self.box.appendChild(g); return g;
    };
    this.cells = pairs.map(function (p, k) {
      var A = p[0] != null ? a[p[0]] : null, B = p[1] != null ? b[p[1]] : null;
      var c = { A: A, B: B, k: k, j: p[1], same: !!(A && B && A.ch === B.ch) && !self.turnAll, live: null };
      if (A && !c.same) c.ga = mkG(A.ch, fsA, A.h);
      if (B) { c.gb = mkG(B.ch, fsB, B.h); if (!c.same) c.gb.classList.add('tmc-g--to'); }
      return c;
    });
    this.totalStag = this.lead + Math.max(0, this.cells.length - 1) * this.stagger + this.dur;
    this.schedule(metrics(cs, 'H'));
    this.set(this.mode, this.t);
  };
  /* 'main' timing, per cell, in ms. Letters that change never travel: the old glyph turns away
     where it stands, the new one turns in where it lands. A shared letter glides (and scales) only
     once every old glyph in its path has turned away, and a new glyph turns in only once its spot
     is clear of old glyphs and gliding letters. So no two glyphs ever cross. */
  Reshaper.prototype.schedule = function (m) {
    var self = this, half = this.dur / 2, cells = this.cells, end = 0;
    var ink = function (b, fs) {
      if (!b) return null;
      var y0 = b.y + (m.asc - m.inkTop) * fs, y1 = b.y + m.asc * fs + 0.02 * fs, ix = b.w * 0.03;
      return { x0: b.x + ix, x1: b.x + b.w - ix, y0: y0, y1: y1 };
    };
    var hit = function (p, q) { return p && q && p.x0 < q.x1 && q.x0 < p.x1 && p.y0 < q.y1 && q.y0 < p.y1; };
    cells.forEach(function (c) {
      var nom = self.lead + c.k * self.stagger;
      c.iA = ink(c.A, self.fsA); c.iB = ink(c.B, self.fs);
      if (c.ga) { c.oS = nom; c.oE = nom + half; }
      c.nom = nom;
    });
    var olds = cells.filter(function (c) { return c.ga; }), glides = [], step = 16;
    var narrow = function (b, c) { if (!b || c <= 0.004) return null; var m = (b.x1 - b.x0) * (1 - c) / 2; return { x0: b.x0 + m, x1: b.x1 - m, y0: b.y0, y1: b.y1 }; };
    var oldAt = function (o, t) { return t < o.oS ? o.iA : t >= o.oE ? null : narrow(o.iA, Math.cos(Math.PI / 2 * inCubic((t - o.oS) / half))); };
    var glideAt = function (g, t, gS) {
      var e = inOutQuint(range(t, gS, gS + self.dur * 0.8)), A = g.iA, B = g.iB;
      return { x0: lerp(A.x0, B.x0, e), x1: lerp(A.x1, B.x1, e), y0: lerp(A.y0, B.y0, e), y1: lerp(A.y1, B.y1, e) };
    };
    var horizon = function () {
      var h = 0; olds.forEach(function (o) { h = Math.max(h, o.oE); }); glides.forEach(function (g) { h = Math.max(h, g.gE); }); return h;
    };
    /* earliest start >= t0 at which box(t, start) meets no other glyph from then on (sampled every 16 ms) */
    var earliest = function (t0, len, boxAt, others) {
      for (var st = t0; st < t0 + 4000; st += step) {
        var ok = true, end = Math.max(st + len, horizon());
        for (var t = st; t <= end + step && ok; t += step) {
          var me = boxAt(t, st); if (!me) continue;
          for (var i = 0; i < others.length && ok; i++) if (hit(me, others[i](t))) ok = false;
        }
        if (ok) return st;
      }
      return t0;
    };
    var oldFns = olds.map(function (o) { return function (t) { return oldAt(o, t); }; });
    cells.forEach(function (c) {
      if (!c.same) return;
      var others = oldFns.concat(glides.map(function (g) { return function (t) { return glideAt(g, t, g.gS); }; }));
      c.gS = earliest(c.nom, this.dur * 0.8, function (t, st) { return glideAt(c, t, st); }, others);
      c.gE = c.gS + this.dur * 0.8; glides.push(c);
    }, this);
    var glideFns = glides.map(function (g) { return function (t) { return glideAt(g, t, g.gS); }; });
    cells.forEach(function (c) {
      if (c.same || !c.gb) return;
      var others = oldFns.filter(function (f, i) { return olds[i] !== c; }).concat(glideFns);
      c.iS = earliest(c.ga ? c.oE - half * 0.15 : c.nom + half, half, function (t, st) {
        return t < st ? null : narrow(c.iB, Math.sin(Math.PI / 2 * outCubic(Math.min(1, (t - st) / half))));
      }, others);
      c.iE = c.iS + half;
    });
    cells.forEach(function (c) {
      c.s0 = Math.min(c.ga ? c.oS : 1e9, c.same ? c.gS : 1e9, c.gb && !c.same ? c.iS : 1e9);
      c.s1 = Math.max(c.ga ? c.oE : 0, c.same ? c.gE : 0, c.gb && !c.same ? c.iE : 0);
      if (c.s0 > c.s1) { c.s0 = c.nom; c.s1 = c.nom + self.dur; }
      end = Math.max(end, c.s1);
    });
    this.total = Math.max(end, this.lead + this.dur);
  };
  /* a steady beat per cell across the whole turn (0..1), for effects keyed to the letters */
  Reshaper.prototype.beatT = function (k, t) {
    var n = this.cells.length, span = this.total * 0.55, step = n > 1 ? (this.total - span) / (n - 1) : 0;
    return range(t * this.total, k * step, k * step + span);
  };
  /* progress of one cell (0..1) at overall t */
  Reshaper.prototype.cellT = function (k, t, mode) {
    if ((mode || this.mode) !== 'main') return clamp((t * this.totalStag - this.lead - k * this.stagger) / this.dur);
    var c = this.cells[k];
    return c ? range(t * this.total, c.s0, c.s1) : clamp(t);
  };
  function placeG(g, box, cx, top, s, c) {
    if (!g) return;
    if (c < 0.004) { put(g, 'visibility', 'hidden'); return; }
    var X = cx - box.w * s * c / 2;
    put(g, 'visibility', '');
    put(g, 'transform', 'translate(' + X.toFixed(2) + 'px,' + top.toFixed(2) + 'px) scale(' + (s * c).toFixed(4) + ',' + s.toFixed(4) + ')');
    /* near edge-on a letter fades out (gone below 20% width), so a frozen frame never shows a thin sliver */
    var q = clamp((c - 0.2) / 0.42), op = q * q * (3 - 2 * q);
    put(g, 'opacity', op < 1 ? op.toFixed(3) : '');
    return { X: X, Y: top, sx: s * c, sy: s, w: box.w * s * c, op: op };
  }
  /* mode 'intro': the from-text turns in; 'main': from turns into to; 'out': the to-text turns away. t in 0..1 */
  Reshaper.prototype.set = function (mode, t) {
    this.mode = mode; this.t = t;
    var turning = t > 0 && t < 1;
    if (turning !== this.turning) { this.turning = turning; this.el.classList.toggle('is-turning', turning); }
    var kB = this.fs / this.fsA;
    for (var i = 0; i < this.cells.length; i++) {
      var c = this.cells[i], A = c.A, B = c.B, live = null;
      var p = mode === 'main' ? 0 : this.cellT(c.k, t, mode), f = inOutCubic(p);
      if (mode === 'intro') {
        var ci = Math.sin(Math.PI / 2 * f);
        if (A && !c.same) { placeG(c.ga, A, A.x + A.w / 2, A.y, 1, ci); }
        if (c.same) live = placeG(c.gb, B || A, A.x + A.w / 2, A.y, 1 / kB, ci);
        else if (c.gb) put(c.gb, 'visibility', 'hidden');
      } else if (mode === 'out') {
        var co = Math.cos(Math.PI / 2 * f);
        if (c.ga) put(c.ga, 'visibility', 'hidden');
        if (B) live = placeG(c.gb, B, B.x + B.w / 2, B.y, 1, co);
        else if (c.gb) put(c.gb, 'visibility', 'hidden');
      } else {
        var tm = t * this.total;
        if (c.same) {
          var e = inOutQuint(range(tm, c.gS, c.gE));
          live = placeG(c.gb, B, lerp(A.x + A.w / 2, B.x + B.w / 2, e), lerp(A.y, B.y, e), lerp(1 / kB, 1, e), 1);
        } else {
          if (c.ga) placeG(c.ga, A, A.x + A.w / 2, A.y, 1, Math.cos(Math.PI / 2 * inCubic(range(tm, c.oS, c.oE))));
          if (c.gb) live = placeG(c.gb, B, B.x + B.w / 2, B.y, 1, Math.sin(Math.PI / 2 * outCubic(range(tm, c.iS, c.iE))));
        }
      }
      c.live = live;
    }
  };
  /* time-driven play, resolves when done */
  Reshaper.prototype.play = function (mode, ms) {
    var self = this; ms = ms || this.total;
    return new Promise(function (done) {
      var t0 = 0;
      (function step(now) { if (!t0) t0 = now; var t = clamp((now - t0) / ms); self.set(mode, t); if (t < 1) requestAnimationFrame(step); else done(); })(performance.now());
    });
  };
  /* the cell that shows to-glyph number `index` (spaces not counted) */
  Reshaper.prototype.cellAt = function (index) {
    var list = this.cells.filter(function (c) { return c.B; });
    list.sort(function (p, q) { return p.j - q.j; });
    return list[index] || null;
  };

  /* ---------- the scene ---------- */
  function rrect(x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    var f = function (v) { return v.toFixed(1); };
    return 'M' + f(x + r) + ' ' + f(y) + 'H' + f(x + w - r) + 'A' + f(r) + ' ' + f(r) + ' 0 0 1 ' + f(x + w) + ' ' + f(y + r) +
      'V' + f(y + h - r) + 'A' + f(r) + ' ' + f(r) + ' 0 0 1 ' + f(x + w - r) + ' ' + f(y + h) +
      'H' + f(x + r) + 'A' + f(r) + ' ' + f(r) + ' 0 0 1 ' + f(x) + ' ' + f(y + h - r) +
      'V' + f(y + r) + 'A' + f(r) + ' ' + f(r) + ' 0 0 1 ' + f(x + r) + ' ' + f(y) + 'Z';
  }
  /* clip an element to a list of rounded boxes (its own coordinates); 'none' once one box covers it */
  function clipBoxes(el, list, vw, vh) {
    var d = '';
    for (var i = 0; i < list.length; i++) {
      var b = list[i]; if (!b || b.w < 0.5 || b.h < 0.5) continue;
      var m = Math.min(b.r, b.w / 2, b.h / 2) * 0.32;
      if (b.x < -m && b.y < -m && b.x + b.w > vw + m && b.y + b.h > vh + m) { put(el, 'clipPath', 'none'); return; }
      if (b.x > vw || b.y > vh || b.x + b.w < 0 || b.y + b.h < 0) continue;
      d += rrect(b.x, b.y, b.w, b.h, b.r);
    }
    put(el, 'clipPath', d ? 'path(\'' + d + '\')' : 'inset(50% 50% 50% 50%)');
  }

  var uid = 0;
  function init(root, opts) {
    opts = Object.assign({
      zoomIn: [0, 0.22], capIn: [0.23, 0.30], swap: [0.35, 0.43], flyB: [0.43, 0.56], capOut: [0.63, 0.67], pan: [0.22, 0.68],
      zoomOut: [0.68, 0.92], closeText: [0.90, 0.98],
      dolly: [1.28, 1.1], panAmount: 0.06, drift: 0.018, opening: true, focus: [0.5, 0.4], veil: 0.9, openUp: [0.8, 1.7],
      turnAt: 500, ledeAt: 1700, cueAt: 2250, openEnd: 3400
    }, opts || {});
    var q = function (s) { return root.querySelector(s); }, qa = function (s, r) { return [].slice.call((r || root).querySelectorAll(s)); };
    var stage = q('.tmc-stage'), photo = q('.tmc-photo'), img = photo && photo.querySelector('img:not(.tmc-photo-b)'), imgB = q('.tmc-photo-b');
    var imgs = [img, imgB].filter(Boolean);
    var open = q('.tmc-open'), close = q('.tmc-close'), word = q('.tmc-word'), time = q('.tmc-time');
    var cap = q('.tmc-caption'), capTitle = q('.tmc-cap-title');
    var capSets = qa('.tmc-cap-set').map(function (s) { return { el: s, lines: qa('.tmc-cap-line > span', s) }; });
    var openRise = qa('.tmc-open .tmc-rise'), openFade = qa('.tmc-open .tmc-fade'), closeFade = qa('.tmc-close .tmc-fade');
    var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var idxs = function (el) { return String(el.dataset.window || '0').trim().split(/[\s,]+/).map(Number); };
    var W1 = new Reshaper(word, { from: word.dataset.from || '', to: word.dataset.to || word.textContent.trim(), stagger: 70, dur: 700, justify: true });
    var W2 = new Reshaper(time, { to: time.dataset.to || time.textContent.trim() });
    W2.t = 1;
    var T1 = capTitle ? new Reshaper(capTitle, { from: capTitle.dataset.from || '', to: capTitle.dataset.to || capTitle.textContent.trim(),
      stagger: 34, dur: 620, turnAll: true, label: capTitle.textContent.trim() }) : null;
    if (T1) T1.mode = 'intro';
    var w1Idx = idxs(word), w2Idx = idxs(time);
    var capBusy = false, G = null, raf = 0, started = false, inView = false, openClock = 0, openDone = !opts.opening, lastNow = 0, fontsOk = false, P = 0;
    var clones = [], capClone = null, remeasure = false;
    /* the second scene shows through the caption title's new letters: imgB sits in a wrapper clipped to
       an SVG clipPath that holds one <text> per glyph, kept on the HTML glyphs' boxes every frame */
    var wrapB = null, clipEl = null, dimA = null, clipId = 'tmc-clip-' + (++uid), SVGNS = 'http://www.w3.org/2000/svg';
    if (imgB && T1 && !reduced) {
      wrapB = document.createElement('div'); wrapB.className = 'tmc-photo-b-wrap';
      imgB.parentNode.insertBefore(wrapB, imgB); wrapB.appendChild(imgB);
      var defs = document.createElementNS(SVGNS, 'svg');
      defs.setAttribute('class', 'tmc-clipdefs'); defs.setAttribute('aria-hidden', 'true'); defs.setAttribute('width', '0'); defs.setAttribute('height', '0');
      clipEl = document.createElementNS(SVGNS, 'clipPath'); clipEl.id = clipId; clipEl.setAttribute('clipPathUnits', 'userSpaceOnUse');
      defs.appendChild(clipEl); root.appendChild(defs);
      dimA = document.createElement('div'); dimA.className = 'tmc-dim'; photo.insertBefore(dimA, wrapB);
    }
    var shade = null;
    if (imgB && !reduced) { shade = document.createElement('div'); shade.className = 'tmc-shade'; photo.appendChild(shade); }

    if (reduced) {
      root.classList.add('tmc--static');
      [open, close].forEach(function (layer, n) {
        var c = photo.cloneNode(true); c.classList.add('tmc-photo--clone'); c.setAttribute('aria-hidden', 'true');
        qa('img', c).forEach(function (ci) { ci.alt = ''; if (ci.classList.contains('tmc-photo-b') !== (n === 1)) ci.remove(); });
        layer.insertBefore(c, layer.firstChild); clones.push(c);
      });
      if (cap && capSets.length > 1) {
        /* the first caption becomes its own still frame */
        capClone = document.createElement('div'); capClone.className = 'tmc-caption tmc-caption--first';
        var h = document.createElement('h2'); h.className = 'tmc-cap-title tmc-cap-title--still'; (capTitle.dataset.from || '').split('|').forEach(function (part, n) {
          if (n) { h.appendChild(document.createTextNode(' ')); h.appendChild(document.createElement('br')); }
          var sp = document.createElement('span'); sp.textContent = part.trim(); h.appendChild(sp);
        });
        capClone.appendChild(h); capClone.appendChild(capSets[0].el.cloneNode(true));
        cap.parentNode.insertBefore(capClone, cap);
        capSets[0].el.remove(); capSets.shift();
      }
    }

    /* window boxes (counters) of a reshaper, in the layer's coordinates; live = as the letters are now */
    function windows(R, list, off, live) {
      var out = [], cs = getComputedStyle(R.el);
      list.forEach(function (idx) {
        var cell = R.cellAt(idx); if (!cell) return;
        var cn = findCounter(cs, cell.B.ch); if (!cn) return;
        var fs = R.fs, ex = cn.stroke * fs * 0.45;
        var L = live ? cell.live : { X: cell.B.x, Y: cell.B.y, sx: 1, sy: 1 };
        if (!L) { out.push(null); return; }
        var lx = cn.x * fs - ex, ly = R.asc + cn.y * fs - ex, w = cn.w * fs + 2 * ex, h = cn.h * fs + 2 * ex, r = cn.r * fs + ex;
        out.push({ x: off.x + L.X + lx * L.sx, y: off.y + L.Y + ly * L.sy, w: w * L.sx, h: h * L.sy, r: r * Math.min(L.sx, L.sy) });
      });
      return out;
    }
    function sEndFor(C, vw, vh) {
      var k = 0.6 * C.r;
      return Math.max(vw / (C.w - k), vh / (C.h - k)) * 1.06;
    }
    function offsetIn(el, layer) {
      var a = el.getBoundingClientRect(), b = layer.getBoundingClientRect();
      return { x: a.left - b.left, y: a.top - b.top };
    }

    /* Measuring is split: the opening needs only the first word; the rest is measured once the
       opening has settled (or at the first scroll), so set-up never blocks the first frames. */
    var restDone = false, lastSize = '';
    function measure(full) {
      var vw = stage.clientWidth, vh = stage.clientHeight;
      if (!vw || !vh) return false;
      put(open, 'transform', '');
      put(open, 'visibility', '');
      W1.fit(); W1.measure();
      var off1 = offsetIn(word, open);
      var rest = windows(W1, w1Idx, off1, false);
      var rr = root.getBoundingClientRect();
      G = Object.assign(G || {}, { vw: vw, vh: vh, off1: off1, C1: rest[0] || null, top: rr.top + window.scrollY,
        len: Math.max(1, root.offsetHeight - vh) });
      G.s1 = G.C1 ? sEndFor(G.C1, vw, vh) : 1;
      lastSize = vw + 'x' + vh;
      restDone = false;
      if (full) measureRest();
      if (reduced) clipBoxes(clones[0], rest, open.offsetWidth, open.offsetHeight);
      return true;
    }
    function measureRest() {
      if (restDone || !G) return;
      restDone = true;
      put(close, 'transform', '');
      var cv0 = close.style.visibility; close.style.visibility = 'hidden';
      W2.fit(); W2.measure();
      if (T1) { put(cap, 'transform', ''); T1.fit(); T1.measure(); measureFly(); }
      G.off2 = offsetIn(time, close);
      G.C2s = windows(W2, w2Idx, G.off2, false);
      G.C2 = G.C2s[0] || null;
      G.s2 = G.C2 ? sEndFor(G.C2, G.vw, G.vh) : 1;
      close.style.visibility = cv0;
      if (reduced) clipBoxes(clones[1], G.C2s, close.offsetWidth, close.offsetHeight);
      if (capClone) {
        /* the still first name: the CSS size is the maximum, shrunk so its longest line fits */
        var st = capClone.firstChild, brs = qa('br', st); st.style.fontSize = '';
        brs.forEach(function (br) { br.style.display = 'none'; });
        var fs0 = parseFloat(getComputedStyle(st).fontSize), avail = capClone.clientWidth, maxH = G.vh * 0.5;
        var one = st.scrollWidth ? Math.min(1, avail / st.scrollWidth) : 1, lines = 1, k = one;
        if (brs.length && one < 0.62) {
          /* too long for one line at a decent size: break it and fit the longest line */
          brs.forEach(function (br) { br.style.display = ''; });
          var widest = 0; qa('span', st).forEach(function (sp) { widest = Math.max(widest, sp.getBoundingClientRect().width); });
          lines = brs.length + 1; k = widest ? Math.min(1, avail / widest) : 1;
        }
        k = Math.min(k * 0.98, maxH / (lines * 0.82 * fs0));
        if (avail && k < 1) st.style.fontSize = (fs0 * k).toFixed(2) + 'px';
      }
    }

    /* the letter of the caption title the camera flies into (data-window on the title; a letter with a
       solid stem, such as I): its ink box in stage coordinates, and the clip glyphs for every new letter */
    function measureFly() {
      G.capO = offsetIn(cap, stage); G.titleO = offsetIn(capTitle, cap);
      var ox = G.capO.x + G.titleO.x, oy = G.capO.y + G.titleO.y;
      G.Z = null;
      var zi = capTitle.dataset.window != null ? +capTitle.dataset.window : -1;
      var zc = zi >= 0 ? T1.cellAt(zi) : null;
      if (!zc) T1.cells.forEach(function (c) { if (!zc && c.B && /[IlH1T]/.test(c.B.ch)) zc = c; });
      if (zc) {
        var cs = getComputedStyle(capTitle); ctx.font = fontAt(cs, 100);
        var m = ctx.measureText(zc.B.ch), fs = T1.fs, inkTop = m.actualBoundingBoxAscent / 100;
        var l = -m.actualBoundingBoxLeft / 100, r = m.actualBoundingBoxRight / 100;
        if (zc.B.ch !== 'I' && zc.B.ch !== 'l' && zc.B.ch !== '1') r = l + (r - l) * 0.3;   /* the stem of H, L, T... */
        G.Z = { x: ox + zc.B.x + l * fs, y: oy + zc.B.y + T1.asc - inkTop * fs, w: (r - l) * fs, h: inkTop * fs };
        G.sZ = Math.max(G.vw / G.Z.w, G.vh / G.Z.h) * 1.12;
      }
      if (!clipEl) return;
      clipEl.textContent = '';
      var tcs = getComputedStyle(capTitle);
      T1.cells.forEach(function (c) {
        c.svg = null; if (!c.B) return;
        var t = document.createElementNS(SVGNS, 'text');
        t.setAttribute('x', '0'); t.setAttribute('y', T1.asc.toFixed(2));
        t.style.fontFamily = tcs.fontFamily; t.style.fontWeight = tcs.fontWeight; t.style.fontSize = T1.fs + 'px';
        t.textContent = c.B.ch; t.style.display = 'none';
        clipEl.appendChild(t); c.svg = t;
      });
    }
    function zoomLayer(layer, C, s, f, vw, vh) {
      var c0x = C.x + C.w / 2, c0y = C.y + C.h / 2;
      var cx = lerp(c0x, vw / 2, f), cy = lerp(c0y, vh / 2, f);
      var tx = cx - c0x * s, ty = cy - c0y * s;
      put(layer, 'transform', s === 1 && !tx && !ty ? '' : 'translate(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px) scale(' + s.toFixed(5) + ')');
      return [tx, ty];
    }
    function onScreen(list, tx, ty, s) {
      return list.map(function (b) { return b && { x: tx + b.x * s, y: ty + b.y * s, w: b.w * s, h: b.h * s, r: b.r * s }; });
    }

    /* how tall the landing window is against the view (1 = exactly the view's height) */
    function tallness(list, vh) { var b = list[0]; return b ? b.h / vh : 0; }
    function toFull(list, f, vw, vh) {
      if (f <= 0) return list;
      return list.map(function (b) {
        return b && { x: lerp(b.x, -4, f), y: lerp(b.y, -4, f), w: lerp(b.w, vw + 8, f), h: lerp(b.h, vh + 8, f), r: lerp(b.r, 0, f) };
      });
    }
    function photoMove(k, px, vw, vh, fy) {
      var lim = (k - 1) * vw / 2, limY = (k - 1) * vh / 2;
      px = clamp(px, -lim, lim);
      var py = clamp(-limY * 0.35 + (fy || 0), -limY, limY);
      var tr = 'translate3d(' + px.toFixed(2) + 'px,' + py.toFixed(2) + 'px,0) scale(' + (k / 1.6).toFixed(4) + ')';   /* laid out at 1.6x */
      imgs.forEach(function (im) { put(im, 'transform', tr); });
    }

    /* mid-scene cut: the title turns into the second place name, whose letters are windows onto the
       second photo; then the camera flies into the stem of one of those letters until it fills the view */
    function flyB(P, vw, vh) {
      if (!imgB || !T1 || !G.Z) return;
      var sw = range(P, opts.swap[0], opts.swap[1]), fb = range(P, opts.flyB[0], opts.flyB[1]), e = inOutSine(fb);
      var s = Math.exp(e * Math.log(G.sZ)), Z = G.Z;
      var czx = Z.x + Z.w / 2, czy = Z.y + Z.h / 2, cx = lerp(czx, vw / 2, e), cy = lerp(czy, vh / 2, e);
      /* a veil of the ground colour comes over the first scene as the title turns, so the photo letters
         stand on a calm ground (as the word did at the start) instead of on rock and snow */
      var dm = opts.veil * inOutCubic(range(P, opts.swap[0] - 0.025, opts.swap[0] + 0.03));
      put(capTitle, '--tmc-veil', (dm / opts.veil).toFixed(3));
      if (dimA) { put(dimA, 'opacity', dm.toFixed(3)); put(dimA, 'visibility', dm > 0.002 ? 'visible' : 'hidden'); }
      put(T1.box, 'opacity', fb > 0 ? (1 - range(fb, 0, 0.22)).toFixed(3) : '');
      if (sw <= 0) {
        put(imgB, 'visibility', 'hidden'); if (img) put(img, 'visibility', '');
        put(cap, 'transform', ''); put(capTitle, 'visibility', '');
        return;
      }
      put(imgB, 'visibility', 'visible');
      /* the stem's box on screen: once it covers the view, the second scene is simply there */
      var zx = cx + s * (Z.x - czx), zy = cy + s * (Z.y - czy);
      var covered = zx < -2 && zy < -2 && zx + Z.w * s > vw + 2 && zy + Z.h * s > vh + 2;
      if (covered || fb >= 1) {
        put(wrapB, 'clipPath', 'none'); if (img) put(img, 'visibility', 'hidden');
        put(cap, 'transform', ''); put(capTitle, 'visibility', 'hidden');
        return;
      }
      if (img) put(img, 'visibility', '');
      put(capTitle, 'visibility', '');
      var ox = G.capO.x + G.titleO.x, oy = G.capO.y + G.titleO.y;
      var tx = cx - s * czx, ty = cy - s * czy;   /* screen = t + s * stage point */
      put(cap, 'transform', s === 1 && fb <= 0 ? '' : 'translate(' + (tx + (s - 1) * G.capO.x).toFixed(2) + 'px,' + (ty + (s - 1) * G.capO.y).toFixed(2) + 'px) scale(' + s.toFixed(5) + ')');
      T1.cells.forEach(function (c) {
        if (!c.svg) return;
        var L = c.live;
        if (!L) { put(c.svg, 'display', 'none'); return; }
        put(c.svg, 'display', '');
        var a = tx + s * (ox + L.X + L.w * (1 - L.op) / 2), b = ty + s * (oy + L.Y);   /* the clip cannot fade: it narrows instead */
        var tr = 'translate(' + a.toFixed(2) + ' ' + b.toFixed(2) + ') scale(' + (s * L.sx * L.op).toFixed(5) + ' ' + (s * L.sy).toFixed(5) + ')';
        if (c.svg.__tr !== tr) { c.svg.__tr = tr; c.svg.setAttribute('transform', tr); }
      });
      put(wrapB, 'clipPath', 'url(#' + clipId + ')');
    }

    function render(now) {
      if (!G) return;
      var vw = G.vw, vh = G.vh;
      P = clamp((window.scrollY - G.top) / G.len);
      if (reduced) return;
      if (!restDone && P > 0.001) measureRest();

      /* opening, time-driven */
      var oc = openDone ? 1e9 : openClock;
      openRise.forEach(function (el) {
        var d = el.classList.contains('tmc-rise--lede') ? opts.ledeAt + (+el.dataset.i || 0) * 110 : el.classList.contains('tmc-rise--cue') ? opts.cueAt : 0;
        var e = outQuart(range(oc, d, d + (d ? 750 : 650)));
        put(el, 'transform', e < 1 ? 'translate3d(0,' + ((1 - e) * 105).toFixed(2) + '%,0)' : 'none');
        put(el, 'visibility', e > 0 ? 'inherit' : 'hidden');   /* inherit, so a hidden layer still hides it */
      });
      W1.set('main', range(oc, opts.turnAt, opts.turnAt + W1.total));
      /* once the window letter has turned, the view through it settles (a slow focus pull) */
      var turnEnd = opts.turnAt + W1.total;
      var settle = lerp(opts.dolly[0] * 1.16, opts.dolly[0], inOutCubic(range(oc, turnEnd - 300, opts.openEnd + 400)));

      var zi = range(P, opts.zoomIn[0], opts.zoomIn[1]), ze = inOutSine(zi);
      var zo = range(P, opts.zoomOut[0], opts.zoomOut[1]), zoe = inOutSine(zo);
      var drift = (1 - ze) * Math.sin(now / 3400) * opts.drift * vw;
      var pa = opts.panAmount * vw, pan = lerp(pa, -pa, inOutSine(range(P, opts.pan[0], opts.pan[1])));
      var k;
      if (P < opts.zoomIn[1] || zi < 1) {
        /* fly in through the counter (log scale = constant camera speed) */
        var s = Math.exp(ze * Math.log(G.s1));
        var t = zoomLayer(open, G.C1, s, ze, vw, vh);
        put(open, 'visibility', '');
        put(close, 'visibility', 'hidden');
        /* the last stretch: the window opens to the whole view and the word fades, so the letter's
           ring never hangs as a bar down the edge of the photo */
        var wb = onScreen(windows(W1, w1Idx, G.off1, true), t[0], t[1], s);
        var up = inOutSine(range(tallness(wb, vh), opts.openUp[0], opts.openUp[1]));
        clipBoxes(photo, toFull(wb, up, vw, vh), vw, vh);
        put(open, 'opacity', up > 0 ? (1 - up).toFixed(3) : '');
        var fo = 1 - range(zi, 0, 0.22);
        openFade.forEach(function (el) { put(el, 'opacity', fo < 1 ? fo.toFixed(3) : ''); put(el, 'visibility', fo > 0 ? '' : 'hidden'); });
        k = lerp(settle, opts.dolly[1], ze);
      } else if (P < opts.zoomOut[0] || !G.C2) {
        put(open, 'visibility', 'hidden'); put(close, 'visibility', 'hidden');
        put(photo, 'clipPath', 'none');
        k = opts.dolly[1];
      } else {
        /* fly back out: the scene shrinks into the time's windows */
        put(open, 'visibility', 'hidden'); put(close, 'visibility', 'visible');
        var s2 = Math.exp((1 - zoe) * Math.log(G.s2));
        var t2 = zoomLayer(close, G.C2, s2, 1 - zoe, vw, vh);
        var cb = onScreen(G.C2s, t2[0], t2[1], s2);
        var dn = zo > 0 ? inOutSine(range(tallness(cb, vh), opts.openUp[0], opts.openUp[1])) : 1;   /* the same, backwards */
        clipBoxes(photo, toFull(cb, dn, vw, vh), vw, vh);
        put(close, 'opacity', dn > 0 ? (1 - dn).toFixed(3) : '');
        k = lerp(opts.dolly[1], opts.dolly[0], zoe);
      }
      var ct = outQuart(range(P, opts.closeText[0], opts.closeText[1]));
      closeFade.forEach(function (el, i) {
        var c = i ? outQuart(range(P, opts.closeText[0] + 0.015, opts.closeText[1])) : ct;
        put(el, 'opacity', c < 1 ? c.toFixed(3) : '');
        put(el, 'visibility', c > 0 ? '' : 'hidden');
        put(el, 'transform', c < 1 ? 'translate3d(0,' + ((1 - c) * 16).toFixed(1) + 'px,0)' : '');
      });
      /* before the fly-in, the photo's focus point sits behind the window letter (so the first view through it is the best part) */
      var fw = 1 - ze, fxo = 0, fyo = 0;
      if (opts.focus && G.C1 && fw > 0) {
        fxo = fw * (G.C1.x + G.C1.w / 2 - vw / 2 - k * (opts.focus[0] - 0.5) * vw);
        fyo = fw * (G.C1.y + G.C1.h / 2 - vh / 2 - k * (opts.focus[1] - 0.5) * vh);
      }
      photoMove(k, pan + drift + fxo, vw, vh, fyo);

      /* caption: the title turns in, turns into the second place (a window onto the second scene),
         the camera flies through it; line sets roll in their masks */
      capBusy = false;
      if (cap) {
        var on = P > opts.capIn[0] - 0.01 && P < opts.capOut[1] + 0.01;
        put(cap, 'visibility', on ? 'visible' : 'hidden');
        if (on && T1) {
          if (P < opts.swap[0]) T1.set('intro', range(P, opts.capIn[0], opts.capIn[1]));
          else T1.set('main', range(P, opts.swap[0], opts.swap[1]));
        }
        if (T1 && P > opts.capIn[0] - 0.01) flyB(P, vw, vh);
        else if (imgB) put(imgB, 'visibility', 'hidden');
        var sw = opts.swap, fl = opts.flyB;
        /* line sets play in time once their moment is crossed (forwards or backwards), so a paused
           scroll never shows a line half-way */
        capSets.forEach(function (set, n) {
          var inA = n === 0 ? opts.capIn[0] + 0.03 : fl[1] - 0.005;
          var outA = n === 0 ? sw[0] - 0.01 : opts.capOut[0];
          if (capSets.length === 1) outA = opts.capOut[0];
          var want = !on || P < inA ? 1 : P >= outA ? -1 : 0;
          if (set.want !== want) {
            set.from = set.lines.map(function (el, i) { return set.cur ? set.cur[i] : want; });
            set.want = want; set.t0 = now;
          }
          var busy = false, any = false;
          set.cur = set.lines.map(function (el, i) {
            var p = outCubic(clamp((now - set.t0 - i * 90) / 560));
            if (p < 1) busy = true;
            var v = lerp(set.from[i], want, p);
            if (Math.abs(v) < 0.999) any = true;
            put(el, 'transform', v ? 'translate3d(0,' + (v * 18).toFixed(2) + 'px,0)' : 'none');
            put(el, 'opacity', Math.abs(v) > 0.001 ? (1 - Math.abs(v)).toFixed(3) : '1');   /* the CSS rest state is 0 */
            return v;
          });
          capBusy = capBusy || busy;
          put(set.el, 'visibility', any ? '' : 'hidden');
        });
        if (shade) {
          var sh = inOutCubic(range(P, fl[1] - 0.02, fl[1] + 0.03)) * (1 - inOutCubic(range(P, opts.capOut[0], opts.capOut[1] + 0.01)));
          put(shade, 'opacity', sh.toFixed(3)); put(shade, 'visibility', sh > 0 ? 'visible' : 'hidden');
        }
      }
    }

    function needLoop() { return inView && (!openDone || capBusy || (P < opts.zoomIn[1] && opts.drift > 0)); }
    function tick(now) {
      raf = 0;
      if (started && !openDone) {
        var dt = lastNow ? Math.min(50, now - lastNow) : 16;
        openClock += dt * (P > 0.004 ? 4 : 1);
        if (openClock > opts.openEnd) { openDone = true; if (remeasure) { remeasure = false; counterCache = {}; measure(true); } }
      }
      lastNow = now;
      render(now);
      if (needLoop()) raf = requestAnimationFrame(tick); else lastNow = 0;
    }
    function kick() { if (!raf && G) raf = requestAnimationFrame(tick); }

    function start() {
      if (started || !fontsOk || !inView) return;
      if (!measure()) return;
      started = true;
      root.classList.add('is-ready');
      if (reduced) { measureRest(); openDone = true; W1.set('main', 1); if (T1) T1.set('main', 1); return; }
      W1.set('main', 0);
      setTimeout(function () {
        if (!restDone) { measureRest(); kick(); }
        /* decode the second scene ahead of time so its first frame does not stall the scroll */
        if (imgB && imgB.decode) imgB.decode().catch(function () {});
      }, opts.opening ? opts.openEnd + 200 : 0);
      if (clamp((window.scrollY - G.top) / G.len) > 0.02) openDone = true;
      kick();
    }

    /* IntersectionObserver does not fire again when a 0x0 frame grows, so the box itself is checked too */
    function boxVisible() {
      var r = stage.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < (window.innerHeight || 0);
    }
    var ro = new ResizeObserver(function () {
      if (!started) { inView = inView || boxVisible(); start(); kick(); return; }
      if (stage.clientWidth + 'x' + stage.clientHeight === lastSize) return;
      if (measure(true)) { render(performance.now()); kick(); }
    });
    ro.observe(stage);
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { inView = e.isIntersecting && (e.boundingClientRect.width > 0 || boxVisible()); });
      if (inView) { start(); kick(); }
    });
    io.observe(root);
    var onScroll = function () { kick(); };
    window.addEventListener('scroll', onScroll, { passive: true });

    var ready = function () { if (fontsOk) return; fontsOk = true; start(); };
    if (document.fonts && document.fonts.load) {
      Promise.all([document.fonts.load(fontAt(getComputedStyle(word), 100), plain(W1.from + W1.to)),
        document.fonts.load(fontAt(getComputedStyle(time), 100), plain(W2.to))])
        .then(function () { return document.fonts.ready; }).then(ready, ready);
      setTimeout(ready, 1400);
      /* any later font (the text face too) moves the layout: measure again, after the opening if it is playing */
      document.fonts.addEventListener && document.fonts.addEventListener('loadingdone', function () {
        if (!started) return;
        if (!openDone && !reduced) { remeasure = true; return; }
        counterCache = {}; if (measure(true)) { render(performance.now()); kick(); }
      });
    } else ready();

    return {
      refresh: function () { if (measure(true)) { render(performance.now()); kick(); } },
      destroy: function () { ro.disconnect(); io.disconnect(); window.removeEventListener('scroll', onScroll); if (raf) cancelAnimationFrame(raf); }
    };
  }

  /* A button (or any short label) that turns into a new label on click. */
  function swapLabel(el, to, opts) {
    var R = el.__tmc || (el.__tmc = new Reshaper(el, Object.assign({ to: el.textContent.trim(), stagger: 26, dur: 460 }, opts || {})));
    if (!R.cells.length) R.measure();
    R.swap(to);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { R.set('main', 1); return Promise.resolve(); }
    R.set('main', 0);
    return R.play('main');
  }

  window.TextMatchCut = { init: init, reshaper: function (el, o) { return new Reshaper(el, o); }, findCounter: findCounter, swapLabel: swapLabel };
})();

/* Spec sheet — window.initSpecSheet(opts) → { destroy(), set(state) }.
   A measured line drawing generated from the model data (side + front elevation) stands on one floor line with a
   photograph shown at the same scale; the height dimensions sit in the gutter and their extension lines run on across
   the photograph. A spec table links to the drawing (hover or tap a row or a dimension), a cm/in toggle rolls every
   number, and a compare marks the other model up like a drawing revision: its outline dashed over the drawing, red-pencil
   revision clouds round what changed, delta triangles keyed to the table rows.
   Mount-safe: nothing is measured at 0×0 (a ResizeObserver lays out), the opening waits for first visibility,
   reduced motion shows the drawn state, destroy() removes every listener, observer, timer and frame. */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 4);
  const FR = { 0: '', 1: '¼', 2: '½', 3: '¾' };
  const MINUS = '−';
  const downClip = (ph) => `inset(${(ph.floor * 100).toFixed(2)}% 0 ${(100 - ph.floor * 100).toFixed(2)}% 0)`;

  function el(tag, cls, parent, attrs) {
    const e = document.createElementNS(NS, tag);
    if (cls) e.setAttribute('class', cls);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function h(tag, cls, parent, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }

  // number formatting -------------------------------------------------------
  function fmtLen(cm, units, signed) {
    const neg = cm < 0; let s;
    if (units === 'in') {
      const q = Math.round(Math.abs(cm) / 2.54 * 4);
      const whole = Math.floor(q / 4), fr = FR[q % 4];
      s = (whole || !fr ? String(whole) : '') + fr;
    } else {
      const v = Math.round(Math.abs(cm) * 2) / 2;
      s = Number.isInteger(v) ? String(v) : v.toFixed(1);
    }
    if (s === '0') return signed ? '0' : s;
    return (neg ? MINUS : signed ? '+' : '') + s;
  }
  function fmtMass(kg, units, signed) {
    const v = units === 'in' ? Math.abs(kg) * 2.20462 : Math.abs(kg);
    const s = (Math.round(v * 10) / 10).toFixed(1);
    return (kg < 0 ? MINUS : signed && kg > 0 ? '+' : '') + s;
  }
  function fmtCount(n, units, signed) {
    const r = Math.round(n);
    return (r < 0 ? MINUS : signed && r > 0 ? '+' : '') + Math.abs(r);
  }
  const FMT = { len: fmtLen, mass: fmtMass, count: fmtCount };
  const UNIT = { len: { cm: 'cm', in: 'in' }, mass: { cm: 'kg', in: 'lb' }, count: { cm: '', in: '' } };

  // geometry ----------------------------------------------------------------
  function mixGeo(a, b, t) {
    const o = {};
    for (const k in a) {
      if (Array.isArray(a[k])) o[k] = a[k].map((v, i) => lerp(v, b[k][i], t));
      else o[k] = lerp(a[k], b[k], t);
    }
    return o;
  }
  function slatSlots(g) {
    const top = g.h - g.finial - g.slatTop; // top edge of the top slat (cm)
    const n = g.slats, span = top - g.slatBottom - g.slatH;
    const gap = n > 1.001 ? span / (n - 1) : span;
    const out = [];
    for (let i = 0; i < 3; i++) {
      const p = clamp(n - i, 0, 1);
      let t = top - i * gap;
      if (t - g.slatH < g.seat + 2) t = g.seat + 2 + g.slatH;
      out.push({ top: t, p });
    }
    return out;
  }

  window.initSpecSheet = function (opts = {}) {
    const root = opts.root || document.querySelector('.ss');
    if (!root) return { destroy() {} };
    const ac = new AbortController();
    const on = (t, ev, fn, o = {}) => t.addEventListener(ev, fn, { ...o, signal: ac.signal });
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const uid = 'ss' + Math.random().toString(36).slice(2, 7);
    const timers = new Set();
    const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };
    let raf = 0, countRaf = 0, ghostAnim = null;

    const dataEl = root.querySelector('.ss-data');
    const data = JSON.parse(dataEl ? dataEl.textContent : '{}');
    const models = {}; (data.models || []).forEach((m) => (models[m.id] = m));
    const ids = (data.models || []).map((m) => m.id);
    if (ids.length < 2) return { destroy() {} };
    const state = {
      units: data.units === 'in' ? 'in' : 'cm',
      primary: models[data.primary] ? data.primary : ids[0],
      compare: data.compare !== false,
      hot: null, pinned: null,
    };
    const other = () => ids.find((i) => i !== state.primary);

    const stage = root.querySelector('.ss-stage');
    const svg = root.querySelector('.ss-svg');
    const labelsEl = root.querySelector('.ss-labels');
    const photo = root.querySelector('.ss-photo');
    const imgs = {}; root.querySelectorAll('.ss-photo-img').forEach((im) => (imgs[im.dataset.model] = im));
    const table = root.querySelector('.ss-table');
    const tok = (name, fb) => { const v = getComputedStyle(root).getPropertyValue(name).trim(); return v || fb; };
    const ms = (name, fb) => { const v = tok(name, ''); const n = parseFloat(v); return isNaN(n) ? fb : /ms$/.test(v) ? n : n * 1000; };

    // ---- SVG skeleton ----
    svg.innerHTML = '';
    const defs = el('defs', null, svg);
    const clip = el('clipPath', null, defs, { id: uid + '-gclip', clipPathUnits: 'userSpaceOnUse' });
    const clipRect = el('rect', null, clip, { x: 0, y: 0, width: 4000, height: 4000 });
    const gLead = el('g', 'ss-leads', svg);
    const gGround = el('g', 'ss-groundg', svg);
    const gSolid = el('g', 'ss-solid', svg);
    const gGhost = el('g', 'ss-ghost', svg, { 'clip-path': `url(#${uid}-gclip)` });
    const gDims = el('g', 'ss-dims', svg);
    const gClouds = el('g', 'ss-clouds', svg);

    const PART_ORDER = {
      fBackL: 1, fBackR: 1, sBack: 1, fFrontL: 2, fFrontR: 2, sFront: 2, fBand: 3, sBand: 3,
      fStr0: 4, fStr1: 4, sStr0: 4, sStr1: 4, fSlat0: 5, fSlat1: 5, fSlat2: 5, fFinL: 6, fFinR: 6, sFin: 6, sSlat: 5,
    };
    const ORDER = ['sStr0', 'sStr1', 'sBand', 'sSlat', 'sBack', 'sFin', 'sFront', 'fBackL', 'fBackR', 'fFinL', 'fFinR', 'fSlat0', 'fSlat1', 'fSlat2', 'fStr0', 'fStr1', 'fBand', 'fFrontL', 'fFrontR'];
    const KEYS = { sSlat: 'slats', fSlat0: 'slats', fSlat1: 'slats', fSlat2: 'slats', fBand: 'seat', sBand: 'seat' };
    function makeParts(g, ghost) {
      const P = {};
      for (const k of ORDER) {
        const p = el('path', 'ss-part', g, ghost ? {} : { pathLength: 1 });
        if (!ghost) p.style.setProperty('--i', PART_ORDER[k]);
        if (KEYS[k]) p.dataset.key = KEYS[k];
        P[k] = p;
      }
      // fine detail (slat sections, rung ends, neck rings, rear legs) and the front centre line: lighter pens
      P.sDet = el('path', 'ss-part ss-det', g, ghost ? {} : { pathLength: 1 });
      P.fDet = el('path', 'ss-part ss-det', g, ghost ? {} : { pathLength: 1 });
      if (!ghost) { P.sDet.style.setProperty('--i', 7); P.fDet.style.setProperty('--i', 7); }
      P.fAxis = el('path', 'ss-axis', g);
      P.hatchT = el('path', 'ss-hatch ss-hatch-t', g);
      P.hatchR = el('path', 'ss-hatch ss-hatch-r', g);
      g.insertBefore(P.hatchT, P.fFrontL); g.insertBefore(P.hatchR, P.fFrontL);
      g.insertBefore(P.fAxis, P.fBackL);
      return P;
    }
    const solidP = makeParts(gSolid, false);
    const ghostP = makeParts(gGhost, true);

    // ground line and photo leads
    const ground = el('path', 'ss-ground', gGround, { pathLength: 1 });
    const groundLead = el('path', 'ss-lead', gLead, { pathLength: 1 });
    const viewLabels = { side: h('span', 'ss-view', labelsEl, 'Side'), front: h('span', 'ss-view', labelsEl, 'Front') };

    function makeDim(key, vertical, i) {
      const g = el('g', 'ss-dim', gDims); g.dataset.key = key; g.style.setProperty('--d', i);
      const d = {
        key, vertical, g,
        ext: el('path', 'ss-ext', g, { pathLength: 1 }),
        a: el('path', 'ss-dl', g, { pathLength: 1 }),
        b: el('path', 'ss-dl', g, { pathLength: 1 }),
        arr: el('path', 'ss-arr', g),
        tick: el('path', 'ss-tick', g),
        hit: el('path', 'ss-hit', g),
        lead: vertical ? el('path', 'ss-lead', gLead, { pathLength: 1 }) : null,
        label: h('span', 'ss-dlabel', labelsEl),
      };
      if (d.lead) { d.lead.dataset.key = key; d.lead.style.setProperty('--d', i); }
      d.label.dataset.key = key;
      d.val = h('span', 'ss-num', d.label);
      return d;
    }
    const dims = { seat: makeDim('seat', true, 0), h: makeDim('h', true, 1), d: makeDim('d', false, 2), w: makeDim('w', false, 3) };

    // ---- table ----
    const rows = data.table || [];
    table.innerHTML = '';
    const head = h('div', 'ss-row ss-row-head', table); head.setAttribute('role', 'row');
    h('span', 'ss-c ss-c-label', head).setAttribute('role', 'columnheader');
    const heads = {};
    ids.forEach((id) => {
      const c = h('span', 'ss-c ss-c-m', head); c.setAttribute('role', 'columnheader'); c.dataset.col = id;
      const b = h('button', 'ss-colbtn', c, models[id].no); b.type = 'button'; b.dataset.value = id;
      b.setAttribute('aria-label', `Show ${models[id].no} ${models[id].name}`);
      heads[id] = c;
    });
    h('span', 'ss-c ss-c-rev', head).setAttribute('role', 'columnheader');
    const headMark = h('span', 'ss-headmark', head); headMark.setAttribute('aria-hidden', 'true');
    const cells = [];
    for (const r of rows) {
      const row = h('div', 'ss-row', table); row.setAttribute('role', 'row'); row.dataset.key = r.key;
      if (r.kind !== 'text') row.tabIndex = 0;
      const lab = h('span', 'ss-c ss-c-label', row); lab.setAttribute('role', 'rowheader');
      h('span', 'ss-lab', lab, r.label);
      const unit = h('span', 'ss-unit', lab);
      const rec = { r, row, unit, col: {} };
      ids.forEach((id) => {
        const c = h('span', 'ss-c ss-c-m', row); c.setAttribute('role', 'cell'); c.dataset.col = id;
        const v = h('span', r.kind === 'text' ? 'ss-txt' : 'ss-num', c);
        const dl = h('span', 'ss-delta', c);
        rec.col[id] = { c, v, dl };
      });
      const rv = h('span', 'ss-c ss-c-rev', row); rv.setAttribute('role', 'cell');
      rec.rev = rv;
      if (r.rev) rv.innerHTML = `<svg viewBox="0 0 24 21" class="ss-tri" aria-hidden="true"><path d="M12 1.5 22.5 19.5H1.5Z"/><text x="12" y="17">${r.rev}</text></svg>`;
      cells.push(rec);
    }

    // ---- roll ----
    const rollTimers = new WeakMap();
    let rollOK = false;
    // every write to a rolling node goes through roll() or setText(): a roll in flight is either left to finish (same
    // target) or cancelled and replaced, so rapid clicks can never leave stale text, spans or a tint behind
    function stopRoll(node) {
      const t = rollTimers.get(node);
      if (t) { clearTimeout(t); timers.delete(t); rollTimers.delete(node); }
      node.classList.remove('is-rolled');
    }
    function setText(node, str) {
      if (node.dataset.v === str && rollTimers.has(node)) return; // already rolling to it
      stopRoll(node);
      node.dataset.v = str;
      if (node.textContent !== str || node.firstElementChild) node.textContent = str;
    }
    function roll(node, str, dir = 1) {
      const old = node.dataset.v ?? node.textContent;
      if (old === str || !rollOK || reduce.matches) { setText(node, str); return; }
      stopRoll(node);
      node.dataset.v = str;
      node.textContent = '';
      const same = old.length === str.length;
      const pairs = same ? [...str].map((ch, i) => [old[i], ch]) : [[old, str]];
      let k = 0;
      const tint = !node.closest('.ss-title');
      if (tint) node.classList.add('is-rolled');
      for (const [a, b] of pairs) {
        if (a === b) { node.appendChild(document.createTextNode(b)); continue; }
        const w = h('span', 'ss-r', node);
        const inner = h('span', 'ss-r-in' + (dir < 0 ? ' is-down' : ''), w);
        inner.style.animationDelay = k++ * 34 + 'ms';
        if (dir < 0) { h('span', null, inner, b); h('span', null, inner, a); } else { h('span', null, inner, a); h('span', null, inner, b); }
      }
      const id = later(() => { rollTimers.delete(node); node.classList.remove('is-rolled'); node.textContent = node.dataset.v; }, ms('--p-roll', 420) + k * 34 + 120);
      rollTimers.set(node, id);
    }

    // ---- layout ----
    let L = null; // layout in px
    let curS = null, curG = null; // current solid and ghost geometry
    const geoOf = (id) => models[id].geo;
    function layout() {
      const r = stage.getBoundingClientRect();
      if (r.width < 40) return false;
      const W = r.width;
      const narrow = W < 620;
      const all = ids.map(geoOf);
      const hMax = Math.max(...all.map((g) => g.h)), dMax = Math.max(...all.map((g) => g.d)), wMax = Math.max(...all.map((g) => g.w));
      const vh = window.innerHeight > 200 ? window.innerHeight : 900;
      const maxH = narrow ? clamp(vh * 0.62, 320, 490) : clamp(vh - 262, 400, 740);
      const top = 26, bottom = narrow ? 64 : 74;
      const gutter = narrow ? [20, 42, 60] : [26, 52, 78];
      const panelCm = 48; // the cut-out chairs are 45-46 cm wide at true scale
      const fixedW = narrow ? gutter[2] + 30 : gutter[2] + 58 + 18;
      const cmW = panelCm + dMax + (narrow ? 0 : wMax);
      const s = Math.max(1, Math.min((W - fixedW) / cmW, (maxH - top - bottom) / hMax));
      const Pw = Math.round(panelCm * s);
      const floorY = Math.round(top + hMax * s);
      const sideX = Pw + gutter[2];
      const frontCx = narrow ? null : sideX + dMax * s + 58 + (wMax * s) / 2;
      const contentW = narrow ? sideX + dMax * s + 30 : frontCx + (wMax * s) / 2 + 18;
      const offX = Math.max(0, Math.round((W - contentW) / 2));
      L = { W, narrow, s, Pw, floorY, sideX, frontCx, top, hMax, dMax, wMax, height: floorY + bottom, gutter, offX };
      stage.style.setProperty('--ss-h', L.height + 'px');
      stage.classList.toggle('is-narrow', narrow);
      svg.setAttribute('viewBox', `0 0 ${W} ${L.height}`);
      svg.setAttribute('width', W); svg.setAttribute('height', L.height);
      svg.style.transform = labelsEl.style.transform = photo.style.transform = offX ? `translateX(${offX}px)` : '';
      photo.style.width = Pw + 'px';
      photo.style.height = floorY + 34 + 'px';
      photo.style.setProperty('--ss-fy', floorY + 'px');
      for (const id of ids) placeImg(id);
      // scale readout: cm on screen per cm of chair
      const ratio = 96 / 2.54 / s;
      const sc = root.querySelector('[data-ss-scale]'); if (sc) sc.textContent = `1 : ${ratio < 10 ? ratio.toFixed(1) : Math.round(ratio)}`;
      placeScaleBar();
      placeHeadMark();
      placeSegMarks();
      return true;
    }
    function placeImg(id) {
      const m = models[id], ph = m.photo, im = imgs[id]; if (!im || !L) return;
      const ih = (m.geo.h * L.s) / (ph.floor - ph.top);
      const iw = ih * ph.aspect;
      im.style.width = iw + 'px'; im.style.height = ih + 'px';
      im.style.left = L.Pw / 2 - ph.cx * iw + 'px';
      im.style.top = L.floorY - ph.floor * ih + 'px';
      im.style.transformOrigin = `${(ph.cx * 100).toFixed(2)}% ${(ph.floor * 100).toFixed(2)}%`;
    }
    const X = (cm, ox) => ox + cm * L.s;
    const Y = (cm) => L.floorY - cm * L.s;
    const f = (n) => Math.round(n * 10) / 10;

    function postPath(x0, w, foot, y0, y1, rake, dome) {
      // x0: left edge at seat level (cm), from floor (y0=0) to y1, top shifted by rake; dome = rounded top
      const taper = 12;
      const fl = x0 + (w - foot) / 2;
      const pts = [];
      let d = `M${f(fl)} ${f(y0)}L${f(x0)} ${f(taper)}`;
      if (rake) d += `L${f(x0)} ${f(y1 * 0.45)}`;
      if (dome) {
        const cy = y1 - w / 2;
        d += `L${f(x0 + rake)} ${f(cy)}C${f(x0 + rake)} ${f(y1 + w * 0.18)} ${f(x0 + rake + w)} ${f(y1 + w * 0.18)} ${f(x0 + rake + w)} ${f(cy)}`;
      } else d += `L${f(x0 + rake)} ${f(y1)}L${f(x0 + rake + w)} ${f(y1)}`;
      if (rake) d += `L${f(x0 + w)} ${f(y1 * 0.45)}`;
      d += `L${f(x0 + w)} ${f(taper)}L${f(fl + foot)} ${f(y0)}Z`;
      void pts;
      return d;
    }
    function finialPath(cx, base, g) {
      const p = g.post, fh = g.finial, nw = p * lerp(0.72, 0.5, g.acorn), bw = p * lerp(0.98, 0.92, g.acorn);
      return `M${f(cx - p / 2)} ${f(base)}L${f(cx - nw / 2)} ${f(base + fh * 0.2)}C${f(cx - bw / 2 - 0.2)} ${f(base + fh * 0.3)} ${f(cx - bw / 2)} ${f(base + fh * 0.78)} ${f(cx)} ${f(base + fh)}C${f(cx + bw / 2)} ${f(base + fh * 0.78)} ${f(cx + bw / 2 + 0.2)} ${f(base + fh * 0.3)} ${f(cx + nw / 2)} ${f(base + fh * 0.2)}L${f(cx + p / 2)} ${f(base)}Z`;
    }
    // a small circle as a polygon (toPx only maps "x y" pairs, so no arcs)
    function ring(cx, cy, r) {
      let d = '';
      for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI * 2; d += (i ? 'L' : 'M') + f(cx + Math.cos(a) * r) + ' ' + f(cy + Math.sin(a) * r); }
      return d;
    }
    const rectPath = (x0, y0, x1, y1) => `M${f(x0)} ${f(y0)}L${f(x1)} ${f(y0)}L${f(x1)} ${f(y1)}L${f(x0)} ${f(y1)}Z`;
    // convert a cm-space path ("x y" pairs, y up) into px for a view origin
    function toPx(d, ox) {
      return d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => `${f(X(+x, ox))} ${f(Y(+y))}`);
    }

    function drawChair(P, g) {
      const sx = L.sideX;
      const postTop = g.h - g.finial;
      // side elevation: front of the chair faces the photograph (left)
      const xb = g.d - g.rake - g.post;
      P.sFront.setAttribute('d', toPx(postPath(0, g.post, g.foot, 0, g.seat + g.cap, 0, true), sx));
      P.sBack.setAttribute('d', toPx(postPath(xb, g.post, g.foot, 0, postTop, g.rake, false), sx));
      P.sFin.setAttribute('d', toPx(finialPath(xb + g.rake + g.post / 2, postTop, g), sx));
      P.sBand.setAttribute('d', toPx(rectPath(g.post * 0.4, g.seat - g.band, xb + g.post * 0.6 + g.rake * 0.3, g.seat), sx));
      g.side.forEach((y, i) => P['sStr' + i].setAttribute('d', toPx(rectPath(g.post * 0.5, y - 0.95, xb + g.post * 0.5, y + 0.95), sx)));
      // side detail: cross-rung ends in section on both posts, the bent slats bowing out behind the back post,
      // the finial's neck ring and the seat rail's top edge
      const rear = (y) => xb + g.post + g.rake * clamp((y - postTop * 0.45) / (postTop * 0.55), 0, 1);
      let sd = '';
      for (const y of g.front) sd += ring(g.post / 2, y, 0.85) + ring(xb + g.post / 2, y + 1.6, 0.85);
      // the slats are bent backwards, so in a side view their middles stand proud of the back post's rear face:
      // a thin band per slat, following the rake, with eased ends (outline pen)
      let ss = '';
      const bow = 1.5, r0 = 0.45;
      for (const sl of slatSlots(g)) {
        if (sl.p < 0.5) continue;
        const t = sl.top, b = sl.top - g.slatH, xt = rear(t), xbm = rear(b);
        ss += `M${f(xt - 0.2)} ${f(t)}L${f(xt + bow - r0)} ${f(t)}Q${f(xt + bow)} ${f(t)} ${f(xt + bow)} ${f(t - r0)}L${f(xbm + bow)} ${f(b + r0)}Q${f(xbm + bow)} ${f(b)} ${f(xbm + bow - r0)} ${f(b)}L${f(xbm - 0.2)} ${f(b)}`;
        sd += `M${f(xt + 0.5)} ${f(t - 0.9)}L${f(xbm + 0.5)} ${f(b + 0.9)}`; // the bend, a fine line inside the band
      }
      P.sSlat.setAttribute('d', toPx(ss, sx));
      // seat weave seen from the side, between the posts
      let sht = '', shr = '';
      { const a0 = g.post + 0.2, a1 = xb - 0.2, y0 = g.seat - g.band, y1 = g.seat;
        const n = Math.max(2, Math.round((a1 - a0) / 2.3));
        for (let i = 1; i < n; i++) { const x = a0 + ((a1 - a0) * i) / n; sht += `M${f(x)} ${f(y0 + 0.35)}L${f(x)} ${f(y1 - 0.35)}`; }
        const m = Math.max(3, Math.round((a1 - a0) / 1.1));
        for (let i = 0; i < m; i++) { const x = a0 + 0.4 + ((a1 - a0 - 1.6) * i) / m; shr += `M${f(x)} ${f(y0 + 0.4)}L${f(x + 0.9)} ${f(y1 - 0.4)}`; }
      }
      const sideHT = toPx(sht, sx), sideHR = toPx(shr, sx);
      P.hatchT.setAttribute('d', sideHT); P.hatchR.setAttribute('d', sideHR);
      P.hatchT.style.opacity = g.tape.toFixed(3); P.hatchR.style.opacity = (1 - g.tape).toFixed(3);
      const sfc = xb + g.rake + g.post / 2, snw = g.post * lerp(0.72, 0.5, g.acorn) * 0.5;
      sd += `M${f(sfc - snw)} ${f(postTop + g.finial * 0.2)}L${f(sfc + snw)} ${f(postTop + g.finial * 0.2)}`;
      P.sDet.setAttribute('d', toPx(sd, sx));
      if (L.narrow) {
        for (const k of ['fDet', 'fAxis', 'fBackL', 'fBackR', 'fFinL', 'fFinR', 'fSlat0', 'fSlat1', 'fSlat2', 'fStr0', 'fStr1', 'fBand', 'fFrontL', 'fFrontR']) P[k].setAttribute('d', '');
        return;
      }
      // front elevation, centred on frontCx
      const ox = L.frontCx - (g.w * L.s) / 2;
      const inset = (g.w - g.backW) / 2;
      const bl = inset, br = g.w - inset - g.post;
      P.fBackL.setAttribute('d', toPx(postPath(bl, g.post, g.foot, 0, postTop, 0, false), ox));
      P.fBackR.setAttribute('d', toPx(postPath(br, g.post, g.foot, 0, postTop, 0, false), ox));
      P.fFinL.setAttribute('d', toPx(finialPath(bl + g.post / 2, postTop, g), ox));
      P.fFinR.setAttribute('d', toPx(finialPath(br + g.post / 2, postTop, g), ox));
      const x1 = bl + g.post * 0.5, x2 = br + g.post * 0.5, mid = (x1 + x2) / 2;
      slatSlots(g).forEach((sl, i) => {
        const p = P['fSlat' + i];
        const t = sl.top, b = sl.top - g.slatH;
        p.setAttribute('d', toPx(`M${f(x1)} ${f(t)}Q${f(mid)} ${f(t + 2.4)} ${f(x2)} ${f(t)}L${f(x2)} ${f(b)}Q${f(mid)} ${f(b + 1.5)} ${f(x1)} ${f(b)}Z`, ox));
        p.style.opacity = sl.p < 0.999 ? sl.p.toFixed(3) : '';
      });
      g.front.forEach((y, i) => P['fStr' + i].setAttribute('d', toPx(rectPath(g.post * 0.5, y - 0.95, g.w - g.post * 0.5, y + 0.95), ox)));
      const bx0 = g.post * 0.45, bx1 = g.w - g.post * 0.45, by0 = g.seat - g.band, by1 = g.seat;
      P.fBand.setAttribute('d', toPx(rectPath(bx0, by0, bx1, by1), ox));
      // seat weave: tape shows as square-ish checks, rush as a twist
      let ht = '', hr = '';
      const n = Math.max(2, Math.round((bx1 - bx0) / 2.3));
      for (let i = 1; i < n; i++) {
        const x = bx0 + ((bx1 - bx0) * i) / n;
        ht += `M${f(x)} ${f(by0 + 0.35)}L${f(x)} ${f(by1 - 0.35)}`;
      }
      const m = Math.max(3, Math.round((bx1 - bx0) / 1.1));
      for (let i = 0; i < m; i++) {
        const x = bx0 + 0.4 + ((bx1 - bx0 - 1.6) * i) / m;
        hr += `M${f(x)} ${f(by0 + 0.4)}L${f(x + 0.9)} ${f(by1 - 0.4)}`;
      }
      P.hatchT.setAttribute('d', sideHT + toPx(ht, ox)); P.hatchR.setAttribute('d', sideHR + toPx(hr, ox));
      // front detail: the slats' bend as a second line, side-rung ends on the legs, neck rings; dash-dot centre line
      let fd = '';
      slatSlots(g).forEach((sl) => {
        if (sl.p < 0.5) return;
        const t = sl.top - 1.1;
        fd += `M${f(x1 + g.post * 0.5)} ${f(t)}Q${f(mid)} ${f(t + 2.1)} ${f(x2 - g.post * 0.5)} ${f(t)}`;
      });
      for (const y of g.side) fd += ring(g.post / 2, y, 0.8) + ring(g.w - g.post / 2, y, 0.8);
      const fnw = g.post * lerp(0.72, 0.5, g.acorn) * 0.5;
      for (const cx of [bl + g.post / 2, br + g.post / 2]) fd += `M${f(cx - fnw)} ${f(postTop + g.finial * 0.2)}L${f(cx + fnw)} ${f(postTop + g.finial * 0.2)}`;
      P.fDet.setAttribute('d', toPx(fd, ox));
      P.fAxis.setAttribute('d', toPx(`M${f(g.w / 2)} ${f(-2.5)}L${f(g.w / 2)} ${f(g.h + 3)}`, ox));
      P.fFrontL.setAttribute('d', toPx(postPath(0, g.post, g.foot, 0, g.seat + g.cap, 0, true), ox));
      P.fFrontR.setAttribute('d', toPx(postPath(g.w - g.post, g.post, g.foot, 0, g.seat + g.cap, 0, true), ox));
    }

    const AR = 7, AW = 2.6;
    function endMarks(x1, y1, x2, y2) {
      const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
      const px = -uy, py = ux;
      const arr = (x, y, sx) => `M${f(x)} ${f(y)}L${f(x + sx * ux * AR + px * AW)} ${f(y + sx * uy * AR + py * AW)}L${f(x + sx * ux * AR - px * AW)} ${f(y + sx * uy * AR - py * AW)}Z`;
      const tk = (x, y) => `M${f(x - 4.2)} ${f(y + 4.2)}L${f(x + 4.2)} ${f(y - 4.2)}`;
      return { arr: arr(x1, y1, 1) + arr(x2, y2, -1), tick: tk(x1, y1) + tk(x2, y2) };
    }
    function setDim(d, x1, y1, x2, y2, ext, lead, value, kind) {
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      d.a.setAttribute('d', `M${f(mx)} ${f(my)}L${f(x1)} ${f(y1)}`);
      d.b.setAttribute('d', `M${f(mx)} ${f(my)}L${f(x2)} ${f(y2)}`);
      const e = endMarks(x1, y1, x2, y2);
      d.arr.setAttribute('d', e.arr); d.tick.setAttribute('d', e.tick);
      d.ext.setAttribute('d', ext);
      d.hit.setAttribute('d', `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`);
      if (d.lead) d.lead.setAttribute('d', lead || '');
      d.label.style.transform = `translate(${f(mx)}px, ${f(my)}px) translate(-50%, -50%)${d.vertical ? ' rotate(-90deg)' : ''}`;
      d.value = value; d.kind = kind;
    }
    function drawDims(g) {
      const s = L.s, fy = L.floorY, sx = L.sideX;
      const xb = g.d - g.rake - g.post;
      const hx = L.Pw + L.gutter[1], sxl = L.Pw + L.gutter[0];
      const topY = Y(g.h), seatY = Y(g.seat);
      const finX = X(xb + g.rake + g.post / 2, sx);
      setDim(dims.h, hx, fy, hx, topY, `M${f(finX - 4)} ${f(topY)}L${f(L.Pw)} ${f(topY)}`, `M${f(L.Pw)} ${f(topY)}L0 ${f(topY)}`, g.h, 'len');
      setDim(dims.seat, sxl, fy, sxl, seatY, `M${f(sx - 3)} ${f(seatY)}L${f(L.Pw)} ${f(seatY)}`, `M${f(L.Pw)} ${f(seatY)}L0 ${f(seatY)}`, g.seat, 'len');
      const dy = fy + 30;
      const dx1 = sx, dx2 = X(g.d, sx);
      setDim(dims.d, dx1, dy, dx2, dy, `M${f(dx1)} ${f(fy + 5)}L${f(dx1)} ${f(dy + 6)}M${f(dx2)} ${f(Y(g.h - g.finial) + 2)}L${f(dx2)} ${f(dy + 6)}`, null, g.d, 'len');
      if (!L.narrow) {
        const wx1 = L.frontCx - (g.w * s) / 2, wx2 = L.frontCx + (g.w * s) / 2;
        setDim(dims.w, wx1, dy, wx2, dy, `M${f(wx1)} ${f(fy + 5)}L${f(wx1)} ${f(dy + 6)}M${f(wx2)} ${f(fy + 5)}L${f(wx2)} ${f(dy + 6)}`, null, g.w, 'len');
      }
      dims.w.g.style.display = dims.w.label.style.display = L.narrow ? 'none' : '';
      const gx2 = L.narrow ? sx + L.dMax * s + 14 : L.frontCx + (L.wMax * s) / 2 + 18;
      ground.setAttribute('d', `M${f(sx - 2)} ${f(fy)}L0 ${f(fy)}M${f(sx - 2)} ${f(fy)}L${f(gx2)} ${f(fy)}`);
      groundLead.setAttribute('d', '');
      viewLabels.side.style.transform = `translate(${f(sx + (L.dMax * s) / 2)}px, ${f(fy + 56)}px) translate(-50%, -50%)`;
      viewLabels.front.style.transform = L.narrow ? 'scale(0)' : `translate(${f(L.frontCx)}px, ${f(fy + 56)}px) translate(-50%, -50%)`;
    }

    // ---- revision clouds ----
    function cloudPath(x0, y0, x1, y1, seed) {
      let r = seed * 9301 + 49297;
      const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
      const pts = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
      let d = `M${f(x0)} ${f(y0)}`;
      for (let e = 0; e < 4; e++) {
        const [ax, ay] = pts[e], [bx, by] = pts[(e + 1) % 4];
        const len = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(len / 11));
        for (let i = 1; i <= n; i++) {
          const t = i / n, x = lerp(ax, bx, t), y = lerp(ay, by, t);
          const seg = len / n, rr = seg * (0.56 + rnd() * 0.12);
          d += `A${f(rr)} ${f(rr)} 0 0 1 ${f(x)} ${f(y)}`;
        }
      }
      return d;
    }
    function buildClouds() {
      gClouds.textContent = '';
      if (!L) return;
      const a = geoOf(state.primary), b = geoOf(other()), s = L.s, sx = L.sideX, fy = L.floorY;
      const out = [];
      const diff = (k) => Math.abs(a[k] - b[k]) >= 0.5;
      if (diff('h') || a.slats !== b.slats) {
        if (L.narrow) {
          const xa = X(Math.min(a.d - a.post - a.rake, b.d - b.post - b.rake), sx) - 12, xb2 = X(Math.max(a.d, b.d), sx) + 12;
          out.push({ n: 1, box: [xa, Y(Math.max(a.h, b.h)) - 12, xb2, Y(Math.min(a.h - a.finial, b.h - b.finial)) + 14] });
        } else {
          const half = (Math.max(a.backW, b.backW) * s) / 2 + 12;
          out.push({ n: 1, box: [L.frontCx - half, Y(Math.max(a.h, b.h)) - 12, L.frontCx + half, Y(Math.min(a.h - a.finial - a.slatTop - a.slatH, b.h - b.finial - b.slatTop - b.slatH)) + 10] });
        }
      }
      if (diff('seat')) {
        out.push({ n: 2, box: [sx - 12, Y(Math.max(a.seat + a.cap, b.seat + b.cap)) - 9, X(Math.max(a.post, b.post), sx) + 30, Y(Math.min(a.seat - a.band, b.seat - b.band)) + 9] });
      }
      if (diff('w') && !L.narrow) {
        const wa = L.frontCx + (Math.min(a.w, b.w) * s) / 2, wb = L.frontCx + (Math.max(a.w, b.w) * s) / 2;
        out.push({ n: 3, box: [wa - Math.max(a.post, b.post) * s - 10, Y(10), wb + 10, fy + 9] });
      }
      if (diff('d')) {
        const da = X(Math.min(a.d - a.rake - a.post, b.d - b.rake - b.post), sx), db = X(Math.max(a.d, b.d), sx);
        out.push({ n: 4, box: [da - 10, Y(10), db + 10, fy + 9] });
      }
      out.forEach((c, i) => {
        const [x0, y0, x1, y1] = c.box;
        const g = el('g', 'ss-cloud', gClouds); g.style.setProperty('--c', i);
        const p = el('path', 'ss-cloud-line', g, { d: cloudPath(x0, y0, x1, y1, c.n * 7 + 3), pathLength: 1 });
        void p;
        const tg = el('g', 'ss-cloud-tri', g, { transform: `translate(${f(x1 - 4)} ${f(y0 - 20)})` });
        el('path', null, tg, { d: 'M12 1.5 22.5 19.5H1.5Z' });
        const t = el('text', null, tg, { x: 12, y: 17 }); t.textContent = c.n;
      });
    }

    // ---- render ----
    function render() {
      if (!L || !curS) return;
      drawChair(solidP, curS);
      drawChair(ghostP, curG);
      drawDims(curS);
      writeDimLabels();
    }
    function dimText(d, v) { return FMT[d.kind || 'len'](v, state.units); }
    function writeDimLabels(rollIt) {
      for (const k in dims) {
        const d = dims[k]; if (d.value == null) continue;
        const target = d.target != null ? d.target : d.value;
        const str = dimText(d, counting ? target * countT : target);
        if (rollIt) roll(d.val, str, rollIt); else setText(d.val, str);
      }
    }

    // ---- table write ----
    let counting = false, countT = 1;
    function cellStrings(rec, id) {
      const r = rec.r, m = models[id], val = m.rows[r.key];
      const p = models[state.primary].rows[r.key];
      if (r.kind === 'text') return { v: val, dl: '', same: val === p };
      const v = FMT[r.kind](val, state.units);
      const delta = val - p;
      const same = Math.abs(delta) < 1e-6;
      const dl = id === state.primary || same ? '' : FMT[r.kind](delta, state.units, true);
      return { v, dl, same };
    }
    function writeTable(rollIt) {
      for (const rec of cells) {
        rec.unit.textContent = UNIT[rec.r.kind] ? UNIT[rec.r.kind][state.units] : '';
        let anyDiff = false;
        for (const id of ids) {
          const { v, dl, same } = cellStrings(rec, id);
          const c = rec.col[id];
          const isP = id === state.primary;
          c.c.classList.toggle('is-primary', isP);
          c.c.classList.toggle('is-same', !isP && same);
          c.c.setAttribute('aria-label', !isP && same ? 'same' : '');
          if (!c.c.getAttribute('aria-label')) c.c.removeAttribute('aria-label');
          if (!isP && !same) anyDiff = true;
          if (rollIt && rec.r.kind !== 'text') roll(c.v, v, rollIt); else setText(c.v, v);
          if (rollIt && dl && c.dl.dataset.v) roll(c.dl, dl, rollIt); else setText(c.dl, dl);
        }
        rec.row.classList.toggle('is-diff', anyDiff);
      }
      for (const id of ids) heads[id].classList.toggle('is-primary', id === state.primary);
    }
    function placeHeadMark() {
      const c = heads[state.primary]; if (!c || !c.offsetWidth) return;
      const b = c.querySelector('.ss-colbtn');
      headMark.style.width = b.offsetWidth + 'px';
      headMark.style.transform = `translateX(${b.offsetLeft}px)`;
    }

    // ---- scale bar ----
    const bar = root.querySelector('.ss-scalebar') || (() => { const b = h('span', 'ss-scalebar', root.querySelector('.ss-block')); b.setAttribute('aria-hidden', 'true'); return b; })();
    bar.textContent = '';
    const ticks = [0, 1, 2, 3].map(() => h('span', 'ss-sb-tick', bar));
    const tickLabels = ticks.map((t) => h('span', 'ss-sb-num', t));
    const barLine = h('span', 'ss-sb-line', bar);
    function placeScaleBar() {
      if (!L) return;
      const step = state.units === 'in' ? 4 * 2.54 : 10;
      ticks.forEach((t, i) => { t.style.transform = `translateX(${f(i * step * L.s)}px)`; roll(tickLabels[i], String(i * (state.units === 'in' ? 4 : 10)) + (i === 3 ? (state.units === 'in' ? ' in' : ' cm') : '')); });
      barLine.style.width = f(3 * step * L.s) + 'px';
      bar.style.width = f(3 * step * L.s + 34) + 'px';
    }

    // ---- segmented controls ----
    const segs = [...root.querySelectorAll('.ss-seg')];
    function placeSegMarks() {
      for (const sg of segs) {
        const on = sg.querySelector('[aria-checked="true"]'), mk = sg.querySelector('.ss-seg-mark');
        if (!on || !mk || !on.offsetWidth) continue;
        mk.style.width = on.offsetWidth + 'px';
        mk.style.transform = `translateX(${on.offsetLeft}px)`;
      }
    }
    function syncControls() {
      for (const sg of segs) {
        const kind = sg.dataset.ssSeg, val = kind === 'model' ? state.primary : state.units;
        sg.querySelectorAll('.ss-seg-btn').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.value === val)));
      }
      const cmp = root.querySelector('[data-ss-compare]');
      if (cmp) cmp.setAttribute('aria-pressed', String(state.compare));
      root.querySelectorAll('[data-ss-other]').forEach((n) => (n.textContent = models[other()].no));
      root.classList.toggle('is-compare', state.compare);
      root.dataset.primary = state.primary;
      root.dataset.units = state.units;
      // compare off: the primary column takes both widths so text values do not wrap into a narrow strip
      ids.forEach((id, i) => root.style.setProperty('--ss-w' + i, state.compare ? 'var(--p-colw)' : id === state.primary ? 'calc(var(--p-colw) * 2 + 10px)' : '0px'));
      placeSegMarks();
    }

    // ---- header text ----
    const tNo = root.querySelector('[data-ss-title-no]'), tName = root.querySelector('[data-ss-title-name]'), lede = root.querySelector('[data-ss-lede]');
    const blockModel = root.querySelector('[data-ss-block-model]'), rev = root.querySelector('[data-ss-rev]');
    function writeHead(animate) {
      const m = models[state.primary];
      if (tNo) roll(tNo, m.no, animate ? (m.no > tNo.dataset.v ? 1 : -1) : 0);
      if (tName) roll(tName, m.name, animate || 0);
      if (lede) {
        lede.getAnimations().forEach((an) => an.cancel());
        if (lede.textContent !== m.lede) {
          if (animate && !reduce.matches && lede.animate) {
            lede.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-6px)' }], { duration: 140, easing: 'ease-in', fill: 'forwards' }).onfinish = (ev) => {
              if (ev && ev.currentTarget && ev.currentTarget.playState === 'idle') return;
              lede.getAnimations().forEach((an) => an.cancel());
              lede.textContent = models[state.primary].lede;
              lede.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)' });
            };
          } else lede.textContent = m.lede;
        }
      }
      if (blockModel) blockModel.textContent = `${m.no} ${m.name}`;
      if (rev) rev.textContent = state.compare ? `marked against ${models[other()].no}` : 'none shown';
    }

    // ---- photos ----
    // the cut-out photograph is re-scaled about its floor point, never double-exposed: the outgoing chair heads
    // half-way (geometrically) to the new true size while it fades out, and only then does the incoming chair take over
    // from that same size and finish the move. The two never show at once.
    function showPhoto(animate, prev) {
      const morph = ms('--p-morph', 800), cut = 0.42;
      for (const id of ids) {
        const im = imgs[id]; if (!im) continue;
        const showing = id === state.primary;
        im.getAnimations().forEach((a) => a.cancel());
        im.style.clipPath = '';
        im.classList.toggle('is-on', showing);
        if (!animate || reduce.matches || !prev || !im.animate) continue;
        const k = geoOf(prev).h / geoOf(state.primary).h; // old height over new
        const mid = Math.sqrt(k); // the hand-over size, relative to the new chair
        if (showing) im.animate([{ transform: `scale(${mid})`, opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: 'none', opacity: 1 }], { duration: morph * (1 - cut), delay: morph * cut, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' });
        else if (id === prev) im.animate([{ transform: 'none', opacity: 1 }, { transform: `scale(${1 / mid})`, opacity: 0 }], { duration: morph * cut, easing: 'cubic-bezier(.55,0,.8,.4)' });
      }
      placeImg(state.primary);
    }

    // ---- ghost (the compared model) ----
    function ghostReveal(show, animate, delay = 0) {
      if (ghostAnim) { ghostAnim.cancel(); ghostAnim = null; }
      const H = L ? L.height : 2000;
      const from = show ? H : 0, to = show ? 0 : H;
      if (!animate || reduce.matches || !clipRect.animate) { clipRect.style.transform = `translateY(${to}px)`; return; }
      clipRect.style.transform = `translateY(${to}px)`;
      ghostAnim = clipRect.animate([{ transform: `translateY(${from}px)` }, { transform: `translateY(${to}px)` }], { duration: show ? 900 : 380, delay, easing: show ? 'cubic-bezier(.45,0,.2,1)' : 'cubic-bezier(.5,0,.8,.4)', fill: 'backwards' });
    }
    function cloudsShow(show, delay = 0) {
      if (!show) { gClouds.classList.remove('is-on'); gClouds.classList.add('is-off'); return; }
      buildClouds();
      gClouds.classList.remove('is-off', 'is-on');
      gClouds.style.setProperty('--cd', delay + 'ms');
      void gClouds.getBoundingClientRect();
      if (reduce.matches) { gClouds.classList.add('is-on', 'is-now'); return; }
      gClouds.classList.add('is-on');
    }

    // ---- morph between models ----
    function morphTo(prevPrimary, animate) {
      const fromS = curS, fromG = curG;
      const toS = geoOf(state.primary), toG = geoOf(other());
      const dur = ms('--p-morph', 800);
      for (const k in dims) dims[k].target = null;
      cancelAnimationFrame(raf); raf = 0;
      if (!animate || reduce.matches || !L) { curS = toS; curG = toG; render(); return; }
      // labels roll to their new values at the start, then travel with their lines
      const oldVals = {}; for (const k in dims) oldVals[k] = dims[k].value;
      const newVals = { h: toS.h, seat: toS.seat, d: toS.d, w: toS.w };
      for (const k in dims) { const d = dims[k]; d.target = newVals[k]; roll(d.val, dimText(d, newVals[k]), newVals[k] >= oldVals[k] ? 1 : -1); }
      const t0 = performance.now();
      const step = (now) => {
        const t = clamp((now - t0) / dur, 0, 1), e = ease(t);
        curS = mixGeo(fromS, toS, e); curG = mixGeo(fromG, toG, e);
        drawChair(solidP, curS); drawChair(ghostP, curG); drawDims(curS);
        if (t < 1) raf = requestAnimationFrame(step);
        else { raf = 0; curS = toS; curG = toG; for (const k in dims) dims[k].target = null; render(); }
      };
      raf = requestAnimationFrame(step);
      void prevPrimary;
    }

    // ---- state changes ----
    function setPrimary(id) {
      if (!models[id] || id === state.primary) return;
      const prev = state.primary; state.primary = id;
      syncControls(); writeHead(true); showPhoto(opened, prev);
      const dur = ms('--p-morph', 800);
      if (state.compare) { gClouds.classList.add('is-off'); later(() => state.compare && opened && cloudsShow(true, 0), reduce.matches ? 0 : dur + 60); }
      morphTo(prev, opened);
      writeTable(opened ? 1 : 0);
      placeHeadMark();
      setHot(state.pinned);
    }
    function setUnits(u) {
      if (u === state.units || (u !== 'cm' && u !== 'in')) return;
      state.units = u; syncControls();
      const dir = u === 'in' ? -1 : 1;
      writeDimLabels(opened ? dir : 0); writeTable(opened ? dir : 0); placeScaleBar();
    }
    function setCompare(v) {
      v = !!v; if (v === state.compare) return;
      state.compare = v; syncControls(); writeHead(false);
      if (opened) { ghostReveal(v, true); cloudsShow(v, v ? 700 : 0); }
      writeTable(0);
    }

    // ---- hover / tap linking ----
    function setHot(key) {
      if (state.hot === key) return;
      state.hot = key;
      root.querySelectorAll('.is-hot').forEach((n) => n.classList.remove('is-hot'));
      root.classList.toggle('has-hot', !!key);
      if (key) root.querySelectorAll(`[data-key="${key}"]`).forEach((n) => n.classList.add('is-hot'));
    }
    const keyOf = (t) => { const n = t && t.closest ? t.closest('[data-key]') : null; return n && root.contains(n) && !n.classList.contains('ss-txtrow') ? n.dataset.key : null; };
    on(root, 'pointerover', (e) => { if (e.pointerType !== 'mouse') return; const k = keyOf(e.target); setHot(k && hotOK(k) ? k : state.pinned); });
    on(root, 'pointerleave', () => setHot(state.pinned));
    const hotOK = (k) => ['h', 'seat', 'w', 'd', 'slats'].includes(k) && !(k === 'w' && L && L.narrow) && !(k === 'slats' && L && L.narrow);
    on(root, 'click', (e) => {
      const seg = e.target.closest('.ss-seg-btn');
      if (seg && root.contains(seg)) { const kind = seg.closest('.ss-seg').dataset.ssSeg; kind === 'model' ? setPrimary(seg.dataset.value) : setUnits(seg.dataset.value); return; }
      const cb = e.target.closest('.ss-colbtn'); if (cb) { setPrimary(cb.dataset.value); return; }
      if (e.target.closest('[data-ss-compare]')) { setCompare(!state.compare); return; }
      const row = e.target.closest('.ss-row[data-key]');
      if (row && row.tabIndex === 0) { const k = row.dataset.key; if (!hotOK(k)) return; state.pinned = state.pinned === k ? null : k; setHot(state.pinned); }
    });
    on(root, 'focusin', (e) => { const row = e.target.closest && e.target.closest('.ss-row[data-key]'); if (row && hotOK(row.dataset.key)) setHot(row.dataset.key); });
    on(root, 'focusout', () => setHot(state.pinned));
    on(root, 'keydown', (e) => {
      const seg = e.target.closest && e.target.closest('.ss-seg');
      if (seg && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        const btns = [...seg.querySelectorAll('.ss-seg-btn')];
        const i = btns.findIndex((b) => b.getAttribute('aria-checked') === 'true');
        const n = btns[(i + (e.key === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length];
        n.focus(); n.click(); e.preventDefault();
      }
      const row = e.target.closest && e.target.closest('.ss-row[data-key]');
      if (row && (e.key === 'Enter' || e.key === ' ')) { row.click(); e.preventDefault(); }
    });

    // ---- opening ----
    let opened = false;
    function count(dur) {
      counting = true; countT = 0;
      const t0 = performance.now();
      const step = (now) => {
        const t = clamp((now - t0) / dur, 0, 1); countT = easeOut(t);
        writeDimLabels();
        if (t < 1) countRaf = requestAnimationFrame(step); else { counting = false; countRaf = 0; writeDimLabels(); }
      };
      countRaf = requestAnimationFrame(step);
    }
    function open() {
      if (opened || !L) return;
      opened = true;
      if (reduce.matches) {
        root.classList.add('is-open', 'is-drawn', 'is-now');
        showPhoto(false); ghostReveal(state.compare, false);
        if (state.compare) cloudsShow(true);
        rollOK = true; return;
      }
      root.classList.add('is-open');
      // photo rises out of the floor line while the drawing is set out
      const im = imgs[state.primary], ph = models[state.primary].photo;
      if (im && im.animate) {
        im.classList.add('is-on'); im.style.clipPath = 'inset(0 0 0 0)';
        im.animate([{ clipPath: downClip(ph) }, { clipPath: 'inset(0 0 0 0)' }], { duration: 1100, delay: 40, easing: 'cubic-bezier(.3,0,.15,1)', fill: 'backwards' });
      }
      const drawEnd = ms('--p-open-dims', 900);
      later(() => count(ms('--p-count', 800)), drawEnd);
      if (state.compare) { ghostReveal(true, true, drawEnd + 500); later(() => cloudsShow(true, 0), drawEnd + 1100); }
      later(() => { root.classList.add('is-drawn'); rollOK = true; }, drawEnd + 1400);
    }
    function ready() { return document.fonts && document.fonts.status !== 'loaded' ? Promise.race([document.fonts.ready, new Promise((r) => later(r, 500))]) : Promise.resolve(); }

    // ---- init ----
    curS = geoOf(state.primary); curG = geoOf(other());
    syncControls(); writeHead(false); writeTable(0);
    clipRect.style.transform = 'translateY(4000px)';
    let visible = false;
    const relayout = () => { if (layout()) { render(); if (opened && state.compare) { buildClouds(); } if (visible) tryOpen(); } };
    const ro = new ResizeObserver(() => relayout());
    ro.observe(stage); ro.observe(root);
    on(window, 'resize', () => relayout());
    function tryOpen() { if (opened || !L || !visible) return; ready().then(() => { if (!destroyed && visible && L) open(); }); }
    const io = new IntersectionObserver((es) => { const e = es[es.length - 1]; visible = e.isIntersecting && e.boundingClientRect.width > 0; tryOpen(); }, { threshold: [0, 0.15] });
    io.observe(stage);
    on(reduce, 'change', () => { if (reduce.matches && opened) { root.classList.add('is-drawn', 'is-now'); } });
    let destroyed = false;

    return {
      set(next = {}) { if (next.units) setUnits(next.units); if (next.primary) setPrimary(next.primary); if ('compare' in next) setCompare(next.compare); },
      destroy() {
        destroyed = true;
        cancelAnimationFrame(raf); cancelAnimationFrame(countRaf);
        for (const id of timers) clearTimeout(id); timers.clear();
        if (ghostAnim) ghostAnim.cancel();
        ro.disconnect(); io.disconnect(); ac.abort();
      },
    };
  };
})();

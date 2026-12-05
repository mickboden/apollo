/* Illustrated product — window.initIllustratedProduct(opts) → { destroy() }.
   The product is drawn here, from millimetre geometry, as a two-ink technical print: octagonal and round solids
   projected with a slight top view, each with a paper knockout, an ink B (enamel) layer and an ink A (line) layer.
   Parts are separate HTML layers, so the exploded view, the press passes only move transforms and opacity.
   Mount-safe: nothing is measured (all offsets are percentages of the part's own box), the opening starts on first
   visibility, reduced motion shows the printed final state, destroy() removes every listener, observer and timer. */
(() => {
  const VB_W = 600, VB_H = 760, S = 2.75, CX = 270, BY = 622, K = 0.2;
  const TAU = Math.PI * 2;
  const r2 = (v) => Math.round(v * 100) / 100;
  const X = (x) => r2(CX + x * S);
  const Y = (y) => r2(BY - y * S);
  const P = (p) => `${X(p[0])} ${Y(p[1])}`;
  const poly = (pts, close = true) => 'M' + pts.map(P).join('L') + (close ? 'Z' : '');
  const ANG = [...Array(8)].map((_, i) => ((22.5 + 45 * i) * Math.PI) / 180);
  const oct = (y, R) => ANG.map((a) => [R * Math.cos(a), y + R * Math.sin(a) * K]);
  const ring = (y, r, t0 = 0, t1 = TAU, n = 32) => [...Array(n + 1)].map((_, i) => { const t = t0 + ((t1 - t0) * i) / n; return [r * Math.cos(t), y + r * Math.sin(t) * K]; });
  const tAt = (f) => Math.PI + Math.acos(-Math.max(-1, Math.min(1, f))); // fraction of radius → angle on the near half
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  function hull(pts) {
    const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (const q of p.reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  }
  const ellPath = (y, r, rk = 1) => { const rx = r2(r * S), ry = r2(r * K * S * rk); return `M${X(-r)} ${Y(y)}A${rx} ${ry} 0 1 0 ${X(r)} ${Y(y)}A${rx} ${ry} 0 1 0 ${X(-r)} ${Y(y)}Z`; };
  const ellPathAt = (x, y, r) => { const rx = r2(r * S), ry = r2(r * S * .78); return `M${X(x - r)} ${Y(y)}A${rx} ${ry} 0 1 0 ${X(x + r)} ${Y(y)}A${rx} ${ry} 0 1 0 ${X(x - r)} ${Y(y)}Z`; };
  const nearHalf = (y, r) => { const rx = r2(r * S), ry = r2(r * K * S); return `M${X(-r)} ${Y(y)}A${rx} ${ry} 0 0 0 ${X(r)} ${Y(y)}`; };

  /* A solid = one painter's step: knockout, ink B fills (tone l|m|s), ink A fills (s = solid, d = dots), strokes. */
  const solid = () => ({ ko: [], b: [], fa: [], a: [] });
  const stroke = (s, d, k) => s.a.push({ d, k });

  function octFrustum(y1, R1, y2, R2, o = {}) {
    const s = solid(), B = oct(y1, R1), T = oct(y2, R2);
    const tones = o.tones || ['m', 'l', 's'];
    s.ko.push(poly(hull(B.concat(T))));
    const faces = [[B[4], B[5], T[5], T[4]], [B[5], B[6], T[6], T[5]], [B[6], B[7], T[7], T[6]]];
    faces.forEach((f, i) => tones[i] && (o.inkA ? s.fa : s.b).push({ d: poly(f), t: tones[i] }));
    if (o.top === 'full' && o.topTone) s.b.push({ d: poly(T), t: o.topTone });
    stroke(s, poly(hull(B.concat(T))), 'o');
    [5, 6].forEach((i) => stroke(s, poly([B[i], T[i]], false), 'e'));
    [4, 7].forEach((i) => stroke(s, poly([B[i], T[i]], false), 'd'));
    if (o.top === 'full') stroke(s, poly(T), 'e');
    else if (o.top === 'near') stroke(s, poly([T[4], T[5], T[6], T[7]], false), 'e');
    if (o.shade !== false) [0.42, 0.66, 0.84].forEach((f) => stroke(s, poly([lerp(B[6], B[7], f), lerp(T[6], T[7], f)], false), 'd'));
    return s;
  }
  // Round solid between two rings; bands of tone across the near face (left to right), shade lines on the right.
  function roundFrustum(y1, r1, y2, r2_, o = {}) {
    const s = solid();
    const bands = o.bands || [[-1, -0.74, 's'], [-0.5, 0.42, 'm'], [0.42, 1, 's']];
    const all = ring(y1, r1, 0, TAU, 40).concat(ring(y2, r2_, 0, TAU, 40));
    const h = hull(all);
    s.ko.push(poly(h));
    for (const [a, b, t] of bands) {
      if (!t) continue;
      const lo = ring(y1, r1, tAt(a), tAt(b), 10), hi = ring(y2, r2_, tAt(a), tAt(b), 10).reverse();
      (o.inkA ? s.fa : s.b).push({ d: poly(lo.concat(hi)), t });
    }
    if (o.top === 'full' && o.topTone) (o.inkA ? s.fa : s.b).push({ d: ellPath(y2, r2_), t: o.topTone });
    stroke(s, poly(h), 'o');
    if (o.top === 'full') stroke(s, ellPath(y2, r2_), 'e');
    else if (o.top === 'near') stroke(s, nearHalf(y2, r2_), 'e');
    if (o.shade !== false && r1 > 4) [0.6, 0.75, 0.86, 0.94].forEach((f) => { const a = ring(y1, r1, tAt(f), tAt(f), 1)[0], b = ring(y2, r2_, tAt(f), tAt(f), 1)[0]; stroke(s, poly([a, b], false), 'd'); });
    return s;
  }
  // Perforations on a top face: perspective dots inside an ellipse.
  function holes(y, r, pitch, rad) {
    let d = '';
    for (let x = -r; x <= r; x += pitch) for (let z = -r; z <= r; z += pitch) {
      if (x * x + z * z > r * r) continue;
      const cx = X(x), cy = Y(y + z * K), rx = r2(rad * S), ry = r2(Math.max(0.35, rad * S * K * 1.6));
      d += `M${r2(cx - rx)} ${cy}a${rx} ${ry} 0 1 0 ${r2(2 * rx)} 0a${rx} ${ry} 0 1 0 ${r2(-2 * rx)} 0Z`;
    }
    return d;
  }

  /* The product: Ottavo, a three-cup stovetop espresso maker (fictional maker). Units are millimetres, y up. */
  function buildParts() {
    const parts = [];
    // 14 funnel (drawn first: it sits inside the boiler)
    {
      const stem = roundFrustum(10, 5.5, 56, 5.5, { bands: [[-1, -0.2, 'm'], [0.3, 1, 's']], shade: false });
      const cone = roundFrustum(56, 6, 62, 31, { bands: [[-1, -0.74, 's'], [-0.5, 0.42, 'l'], [0.42, 1, 'm']], shade: false });
      const cup = roundFrustum(62, 31, 86, 31, { bands: [[-1, -0.74, 'm'], [-0.5, 0.42, 'l'], [0.42, 1, 'm']] });
      const flange = roundFrustum(86, 34.5, 88.2, 34.5, { top: 'full', topTone: 'l', bands: [[-1, 1, 'm']], shade: false });
      flange.a.push({ d: ellPath(88.2, 29.5), k: 'd' });
      flange.fa.push({ d: holes(88.2, 26.5, 4.4, 0.85), t: 's' });
      parts.push({ id: 'funnel', num: 14, solids: [stem, cone, cup, flange], ext: [10, 89], call: [{ n: 14, at: [26, 74], side: 'r' }] });
    }
    // 10 boiler, 12 safety valve
    {
      const plinth = octFrustum(0, 47, 5, 47, { tones: ['s', 's', 's'], shade: false });
      const body = octFrustum(5, 46, 70, 37.5, { top: 'full', topTone: 'l' });
      const neck = roundFrustum(70, 34, 84, 34, { top: 'full', bands: [[-1, -0.74, 'm'], [-0.5, 0.42, 'l'], [0.42, 1, 'm']] });
      [72.6, 75.4, 78.2, 81].forEach((y) => neck.a.push({ d: nearHalf(y, 34), k: 'd' }));
      neck.fa.push({ d: ellPath(84, 31), t: 'd' });
      neck.a.push({ d: ellPath(84, 31), k: 'd' });
      const valve = solid();
      const vx = X(28), vy = Y(40), vr = r2(5.4 * S), vry = r2(5.4 * S * 0.86);
      const vc = `M${r2(vx - vr)} ${vy}a${vr} ${vry} 0 1 0 ${r2(2 * vr)} 0a${vr} ${vry} 0 1 0 ${r2(-2 * vr)} 0Z`;
      valve.ko.push(vc); valve.b.push({ d: vc, t: 'l' }); valve.a.push({ d: vc, k: 'e' });
      const hx = [...Array(6)].map((_, i) => { const a = (Math.PI / 3) * i + Math.PI / 6; return `${r2(vx + Math.cos(a) * 3.3 * S)} ${r2(vy + Math.sin(a) * 3.3 * S * 0.86)}`; });
      valve.a.push({ d: 'M' + hx.join('L') + 'Z', k: 'd' });
      valve.fa.push({ d: `M${r2(vx - 2.2)} ${vy}a2.2 2 0 1 0 4.4 0a2.2 2 0 1 0 -4.4 0Z`, t: 's' });
      parts.push({ id: 'boiler', num: 10, solids: [plinth, body, neck, valve], ext: [0, 85], call: [{ n: 10, at: [-30, 38], side: 'l' }, { n: 12, at: [33, 42], side: 'r', sub: true }] });
    }
    // 18 filter plate
    {
      const plate = roundFrustum(86.5, 29.5, 87.7, 29.5, { top: 'full', topTone: 'l', bands: [[-1, 1, 'm']], shade: false });
      plate.a.push({ d: ellPath(87.7, 26.5), k: 'd' });
      plate.fa.push({ d: holes(87.7, 24.5, 3.6, 0.75), t: 's' });
      parts.push({ id: 'filter', num: 18, solids: [plate], ext: [86.5, 88], call: [{ n: 18, at: [-25, 87.4], side: 'l' }] });
    }
    // 16 gasket (rubber: ink A)
    {
      const g = roundFrustum(88.4, 34, 91.4, 34, { top: 'full', inkA: true, bands: [[-1, -0.7, 's'], [-0.45, 1, 's']], shade: false });
      g.fa.push({ d: ellPath(91.4, 34) + ellPath(91.4, 27.5), t: 'd', rule: 'evenodd' });
      g.a.push({ d: ellPath(91.4, 27.5), k: 'd' });
      parts.push({ id: 'gasket', num: 16, solids: [g], ext: [88.4, 92], call: [{ n: 16, at: [31, 89.6], side: 'r' }] });
    }
    // 20 collector, 22 handle
    {
      const base = octFrustum(74, 37.5, 94, 38.6, { top: 'none', shade: false });
      const body = octFrustum(94, 38.6, 148, 47, { top: 'full', topTone: 'l' });
      body.fa.push({ d: poly(oct(148, 44.2)), t: 'd' });
      body.a.push({ d: poly(oct(148, 44.2)), k: 'd' });
      body.a.push({ d: poly([[-6, 80], [-6, 139]], false), k: 'h' }, { d: poly([[6, 80], [6, 139]], false), k: 'h' });
      const spout = solid();
      const sp = `M${P([-40.6, 129])}Q${P([-46.5, 142])} ${P([-57.5, 150.4])}L${P([-43.4, 151.6])}L${P([-43.4, 144.4])}Z`;
      spout.ko.push(sp); spout.b.push({ d: sp, t: 's' }); spout.a.push({ d: sp, k: 'o' });
      spout.a.push({ d: `M${P([-57.5, 150.4])}L${P([-43.4, 148])}`, k: 'd' });
      // 22 handle: a C-shaped bakelite grip with depth (its top face seen from above), a halftone highlight along
      // the outer curve, held by a riveted strap at the rim and a collar at the base.
      const grip = (dx, dy) => { const Q = (x, y) => P([x + dx, y + dy]);
        return `M${Q(42.5, 147.2)}C${Q(63, 150)} ${Q(82, 145.5)} ${Q(86.8, 131.5)}C${Q(91, 118.5)} ${Q(86, 104.4)} ${Q(71.5, 99.4)}` +
          `C${Q(63.5, 96.8)} ${Q(54, 98)} ${Q(46, 100)}L${Q(46, 108)}C${Q(56, 107.2)} ${Q(67, 108.4)} ${Q(71.6, 114.6)}` +
          `C${Q(75, 119.5)} ${Q(74.8, 128)} ${Q(71.4, 132.4)}C${Q(66.5, 136.2)} ${Q(58, 136.6)} ${Q(44, 136.4)}Z`; };
      const depth = grip(-0.5, 2.6), face = grip(0, 0);
      const handleTop = solid();
      handleTop.ko.push(depth); handleTop.fa.push({ d: depth, t: 'd' }); handleTop.a.push({ d: depth, k: 'e' });
      const handle = solid();
      const shine = `M${P([56, 146.5])}C${P([70, 146.5])} ${P([80.8, 141.8])} ${P([84.1, 131.4])}C${P([85.1, 127.6])} ${P([84.9, 123.4])} ${P([84.3, 120.4])}C${P([83.2, 128])} ${P([78.2, 139.8])} ${P([56, 144.9])}Z`;
      const lowShine = `M${P([50, 102.6])}C${P([58, 100.6])} ${P([66, 100.8])} ${P([72, 103.6])}C${P([66, 102.6])} ${P([58, 102.8])} ${P([50, 104.2])}Z`;
      handle.ko.push(face);
      handle.fa.push({ d: face + shine + lowShine, t: 's', rule: 'evenodd' }, { d: shine, t: 'd' });
      handle.a.push({ d: face, k: 'o' });
            // strap at the rim: a pressed steel band round the grip's top arm with one rivet
      const strap = solid();
      const st = `M${P([39.6, 139.2])}L${P([50.4, 139.2])}Q${P([53, 139.2])} ${P([53, 142.9])}Q${P([53, 146.8])} ${P([50.4, 146.8])}L${P([39.6, 146.8])}Z`;
      strap.ko.push(st); strap.b.push({ d: st, t: 'm' });
      strap.a.push({ d: st, k: 'e' }, { d: poly([[39.6, 140.7], [51.6, 140.7]], false), k: 'd' });
      strap.ko.push(ellPathAt(48.6, 142.9, 1.5)); strap.fa.push({ d: ellPathAt(48.6, 142.9, 1.5), t: 's' });
      // collar at the base: the grip's lower arm plugs into a boss cast on the collector, fixed by a screw
      const collar = solid();
      const cl = `M${P([36, 98.6])}L${P([47.4, 98.6])}Q${P([50, 98.6])} ${P([50, 103.3])}Q${P([50, 108])} ${P([47.4, 108])}L${P([36, 108])}Z`;
      collar.ko.push(cl); collar.b.push({ d: cl, t: 'm' }, { d: poly([[36, 98.6], [47.4, 98.6], [47.4, 100.4], [36, 100.4]]), t: 's' });
      collar.a.push({ d: cl, k: 'e' }, { d: poly([[47.4, 98.9], [47.4, 107.7]], false), k: 'd' });
      collar.ko.push(ellPathAt(43.4, 104, 1.6)); collar.fa.push({ d: ellPathAt(43.4, 104, 1.6), t: 's' });
      collar.a.push({ d: poly([[42.4, 104], [44.4, 104]], false), k: 'd' });
      parts.push({ id: 'collector', num: 20, solids: [base, body, spout, handleTop, handle, strap, collar], ext: [74, 152], call: [{ n: 20, at: [-34, 118], side: 'l' }, { n: 22, at: [84, 120], side: 'r', sub: true }] });
    }
    // 24 lid, 26 knob
    {
      const rim = octFrustum(148, 47, 151, 47, { tones: ['s', 's', 's'], shade: false });
      const dome = octFrustum(151, 47, 159, 37, { top: 'full', topTone: 'l', tones: ['m', 'l', 'm'], shade: false });
      const hinge = solid();
      const hg = poly([[43.2, 148.2], [49.4, 148.2], [49.4, 152.6], [43.2, 152.6]]);
      hinge.ko.push(hg); hinge.fa.push({ d: hg, t: 'd' }); hinge.a.push({ d: hg, k: 'e' }, { d: poly([[46.3, 148.2], [46.3, 152.6]], false), k: 'd' });
      const stem = roundFrustum(159, 4.2, 162.2, 4.2, { inkA: true, bands: [[-1, 1, 's']], shade: false });
      const knob = roundFrustum(162, 9.5, 169.5, 8.2, { top: 'full', topTone: 's', inkA: true, bands: [[-1, -0.66, 's'], [-0.4, 1, 's']], shade: false });
      parts.push({ id: 'lid', num: 24, solids: [rim, dome, hinge, stem, knob], ext: [147, 171], call: [{ n: 24, at: [-36, 153], side: 'l' }, { n: 26, at: [9, 166], side: 'r', sub: true }] });
    }
    // Exploded offsets: stack bottom → top with gaps (the funnel stem stays inside the boiler), centred on the assembly.
    const order = ['boiler', 'funnel', 'filter', 'gasket', 'collector', 'lid'];
    const gaps = { funnel: -38, filter: 12, gasket: 10, collector: 13, lid: 14 };
    const by = Object.fromEntries(parts.map((p) => [p.id, p]));
    let top = null;
    for (const id of order) { const p = by[id]; p.off = top === null ? 0 : top + gaps[id] - p.ext[0]; top = p.ext[1] + p.off; }
    const lo = Math.min(...parts.map((p) => p.ext[0] + p.off)), hi = Math.max(...parts.map((p) => p.ext[1] + p.off));
    const c = (lo + hi) / 2 - 85;
    parts.forEach((p) => { p.off -= c; });
    const zoom = Math.min(1, 640 / ((hi - lo) * S));
    return { parts, zoom, order };
  }
  const GEO = buildParts();

  const ATTR = (o) => Object.entries(o).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => `${k}="${v}"`).join(' ');
  function partSvg(p, n) {
    let ys = [];
    p.solids.forEach((s) => s.ko.forEach((k) => { const d = typeof k === 'string' ? k : k.d; (d.match(/-?\d+(\.\d+)?/g) || []).forEach((v, i) => { if (i % 2) ys.push(+v); }); }));
    const pad = 46, y0 = Math.floor(Math.min(...ys) - pad), y1 = Math.ceil(Math.max(...ys) + pad), h = y1 - y0;
    const fillB = (t) => (t === 's' ? 'var(--ip-bs)' : `url(#ip${t}${n})`);
    const fillA = (t) => (t === 's' ? 'var(--ip-fa)' : `url(#ipd${n})`);
    let body = '';
    for (const s of p.solids) {
      body += '<g class="ip-solid">';
      for (const k of s.ko) body += `<path class="ip-ko" ${ATTR({ d: typeof k === 'string' ? k : k.d, 'fill-rule': k.rule })}/>`;
      if (s.b.length) body += `<g class="ip-b">${s.b.map((f) => `<path d="${f.d}" fill="${fillB(f.t)}"/>`).join('')}</g>`;
      if (s.fa.length) body += `<g class="ip-fa">${s.fa.map((f) => `<path ${ATTR({ d: f.d, fill: fillA(f.t), 'fill-rule': f.rule })}/>`).join('')}</g>`;
      body += `<g class="ip-a">${s.a.map((l) => (l.k === 'h' || l.k === 'c' ? `<path class="ip-k-${l.k} ip-dash" d="${l.d}"/>` : `<path class="ip-k-${l.k} ip-draw" pathLength="1" d="${l.d}"/>`)).join('')}</g>`;
      body += '</g>';
    }
    // Callouts: patent-style reference numerals with a soft leader, shown in the exploded view.
    let call = '';
    for (const c of p.call) {
      const ax = X(c.at[0]), ay = Y(c.at[1]), left = c.side === 'l';
      const lx = left ? 64 : 536, ly = r2(ay - 16);
      const tx = left ? lx - 8 : lx + 8;
      const mid = r2((lx + ax) / 2);
      call += `<g class="ip-call${c.sub ? ' ip-sub' : ''}" data-n="${c.n}"><path class="ip-lead" pathLength="1" d="M${lx} ${ly}C${mid} ${ly} ${r2(mid + (left ? 12 : -12))} ${ay} ${ax} ${ay}"/>` +
        `<circle class="ip-tip" cx="${ax}" cy="${ay}" r="1.8"/><text class="ip-num" x="${tx}" y="${ly}" text-anchor="${left ? 'end' : 'start'}" dominant-baseline="central">${c.n}</text></g>`;
    }
    return { y0, h, svg: `<svg viewBox="0 ${y0} ${VB_W} ${h}" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">${body}${call}</svg>` };
  }
  function defs(n) {
    return `<svg class="ip-defs" width="0" height="0" aria-hidden="true" focusable="false"><defs>
      <pattern id="ipl${n}" width="3.6" height="3.6" patternUnits="userSpaceOnUse" patternTransform="rotate(15)"><circle cx="1.8" cy="1.8" r="0.7" fill="var(--ink-b)"/></pattern>
      <pattern id="ipm${n}" width="3.6" height="3.6" patternUnits="userSpaceOnUse" patternTransform="rotate(15)"><circle cx="1.8" cy="1.8" r="1.22" fill="var(--ink-b)"/></pattern>
      <pattern id="ipd${n}" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(75)"><circle cx="1.5" cy="1.5" r="0.95" fill="var(--ink-a)"/></pattern>
      <pattern id="ipy${n}" width="3.4" height="3.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V3.4" stroke="var(--ink-b)" stroke-width="1.15"/></pattern>
      <pattern id="ipx${n}" width="4.2" height="4.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V4.2" stroke="var(--ink-a)" stroke-width="0.9"/></pattern>
    </defs></svg>`;
  }
  function overlays() {
    // Axis (dash-dot centre line through the stack) and the assembled view's dimensions.
    const ax = X(0);
    const axis = `<svg class="ip-axis" viewBox="0 0 ${VB_W} ${VB_H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false"><path class="ip-k-c" d="M${ax} ${Y(232)}V${Y(-62)}"/></svg>`;
    const lx = X(-62), y0 = Y(0), y1 = Y(170), bx0 = X(-43.4), bx1 = X(43.4), by = r2(Y(0) + 34);
    const arrow = (x, y, dx, dy) => `M${x} ${y}l${r2(dx * 7 - dy * 2.2)} ${r2(dy * 7 - dx * 2.2)}l${r2(dy * 4.4)} ${r2(dx * 4.4)}Z`;
    const dims = `<svg class="ip-dims" viewBox="0 0 ${VB_W} ${VB_H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      <g class="ip-dimlines"><path class="ip-draw" pathLength="1" d="M${r2(lx - 6)} ${y0}H${X(-50)}"/><path class="ip-draw" pathLength="1" d="M${r2(lx - 6)} ${y1}H${X(-12)}"/><path class="ip-draw" pathLength="1" d="M${lx} ${y0}V${y1}"/>
      <path class="ip-draw" pathLength="1" d="M${bx0} ${r2(Y(0) + 10)}V${r2(by + 6)}M${bx1} ${r2(Y(0) + 10)}V${r2(by + 6)}"/><path class="ip-draw" pathLength="1" d="M${bx0} ${by}H${bx1}"/></g>
      <g class="ip-arrows"><path d="${arrow(lx, y0, 0, -1)}"/><path d="${arrow(lx, y1, 0, 1)}"/><path d="${arrow(bx0, by, 1, 0)}"/><path d="${arrow(bx1, by, -1, 0)}"/></g>
      <text class="ip-dimtext" x="${r2(lx - 10)}" y="${r2((y0 + y1) / 2)}" transform="rotate(-90 ${r2(lx - 10)} ${r2((y0 + y1) / 2)})" text-anchor="middle">170</text>
      <text class="ip-dimtext" x="${X(0)}" y="${r2(by + 18)}" text-anchor="middle">87</text></svg>`;
    return axis + dims;
  }

  let seq = 0;
  function makeStage(inks, mode) {
    const n = ++seq;
    const stage = document.createElement('div');
    stage.className = 'ip-stage' + (mode === 'lines' ? ' is-lines' : '');
    stage.style.cssText = `--ink-a:${inks.a};--ink-b:${inks.b};--mx:${inks.mx || 0};--my:${inks.my || 0};--zoom:${GEO.zoom}`;
    let html = defs(n);
    const z = ['funnel', 'boiler', 'filter', 'gasket', 'collector', 'lid'];
    for (const id of z) {
      const p = GEO.parts.find((q) => q.id === id), { y0, h, svg } = partSvg(p, n);
      const dy = r2(((-p.off * S) / h) * 100);
      const i = GEO.order.indexOf(id);
      html += `<div class="ip-part" data-part="${id}" style="top:${r2((y0 / VB_H) * 100)}%;height:${r2((h / VB_H) * 100)}%;--dy:${dy}%;--i:${i}">${svg}</div>`;
    }
    html += overlays();
    stage.innerHTML = html;
    return stage;
  }

  window.initIllustratedProduct = function (opts = {}) {
    const root = opts.root || document.querySelector('.ip');
    if (!root) return { destroy() {} };
    const sheet = root.querySelector('.ip-sheet');
    const host = root.querySelector('.ip-passes');
    if (!sheet || !host) return { destroy() {} };
    const ac = new AbortController();
    const on = (el, ev, fn, o = {}) => el.addEventListener(ev, fn, { ...o, signal: ac.signal });
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const timers = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
    const anims = new Set();
    const frames = new Set();
    const rows = [...root.querySelectorAll('.ip-row')];
    const radios = [...root.querySelectorAll('.ip-variant input')];
    const toggle = root.querySelector('.ip-toggle');
    const caption = root.querySelector('.ip-caption');
    const css = () => getComputedStyle(root);
    const token = (name) => css().getPropertyValue(name).trim();
    const variantInks = (i) => ({ a: token(`--p-v${i}-a`), b: token(`--p-v${i}-b`) });
    const misreg = () => { const m = parseFloat(token('--p-misreg')) || 0; const a = Math.random() * TAU, r = m * (0.55 + Math.random() * 0.45); return { mx: r2(Math.cos(a) * r), my: r2(Math.sin(a) * r) }; };

    let vIndex = Math.max(0, radios.findIndex((r) => r.checked));
    let shown = { ...variantInks(vIndex), ...misreg() }; // inks on the sheet now
    let current = null, open = false, pinned = false, active = '', started = false, passing = false, closeT = 0;

    function mount(stage) {
      const pass = document.createElement('div'); pass.className = 'ip-pass';
      const inner = document.createElement('div'); inner.className = 'ip-pass-in';
      inner.append(stage); pass.append(inner); host.append(pass);
      applyActive(stage);
      return pass;
    }
    function applyActive(scope) {
      scope.querySelectorAll('.ip-part').forEach((el) => el.classList.toggle('is-active', el.dataset.part === active));
    }
    // A press pass: the platen comes down and the new impression is struck over the old print, a few px off
    // register and slightly large, then settles home. The old print stays underneath until the new one covers it
    // completely (no blank frame); the page's own ink (title, chips, note) changes at the strike, on the same
    // timeline. Opacity and transforms only; every colour change runs the full pass, however often it is asked for.
    const platen = document.createElement('div'); platen.className = 'ip-platen'; platen.setAttribute('aria-hidden', 'true');
    host.after(platen);
    function pass(inks, onStrike) {
      const stage = makeStage(inks, 'full');
      const el = mount(stage);
      if (reduce.matches || !started) { if (current) current.remove(); current = el; if (onStrike) onStrike(); return Promise.resolve(); }
      const ms = parseFloat(token('--p-pass-ms')) || 640, ease = token('--p-ease-pass') || 'ease-out';
      const off = parseFloat(token('--p-press-off')) || 7, shade = parseFloat(token('--p-press-shadow')) || .12;
      const ang = Math.random() * TAU, ox = r2(Math.cos(ang) * off), oy = r2(Math.sin(ang) * off);
      const a1 = el.animate([
        { offset: 0, opacity: 0, transform: `translate(${ox}px, ${oy}px) scale(1.015)` },
        { offset: .3, opacity: 0, transform: `translate(${ox}px, ${oy}px) scale(1.015)`, easing: 'cubic-bezier(.5, 0, 1, 1)' },
        { offset: .37, opacity: .9, transform: `translate(${r2(ox * .5)}px, ${r2(oy * .5)}px) scale(1)`, easing: ease },
        { offset: .5, opacity: 1, transform: `translate(${r2(ox * .15)}px, ${r2(oy * .1)}px) scale(1)`, easing: ease },
        { offset: 1, opacity: 1, transform: 'translate(0, 0) scale(1)' },
      ], { duration: ms, fill: 'both' });
      const a2 = platen.animate([
        { offset: 0, opacity: 0 }, { offset: .36, opacity: shade, easing: 'ease-in' }, { offset: .5, opacity: shade * .3 }, { offset: 1, opacity: 0 },
      ], { duration: ms, fill: 'none', easing: 'ease-in' });
      const a3 = host.animate([
        { offset: 0, transform: 'scale(1)' }, { offset: .36, transform: 'scale(1)', easing: 'cubic-bezier(.5, 0, 1, 1)' },
        { offset: .41, transform: 'scale(.992)', easing: 'cubic-bezier(.2, 0, .2, 1)' }, { offset: 1, transform: 'scale(1)' },
      ], { duration: ms, fill: 'none' });
      [a1, a2, a3].forEach((a) => anims.add(a));
      // the strike is read off the animation clock, so the page's ink lands with the print even if frames are late
      let fired = !onStrike;
      if (onStrike) { const tick = () => { if (fired) return; if (a1.playState !== 'running' || (a1.currentTime || 0) >= ms * .34) { fired = true; onStrike(); } else frames.add(requestAnimationFrame(tick)); }; frames.add(requestAnimationFrame(tick)); }
      return a1.finished.then(() => {
        [a1, a2, a3].forEach((a) => anims.delete(a));
        host.querySelectorAll('.ip-pass').forEach((p) => p !== el && p.remove());
        current = el; a1.cancel();
        if (!fired) { fired = true; onStrike(); }
      }, () => {});
    }
    // Ink by ink: the enamel ink first, then the line ink, each on its own pass with its own misregistration.
    let target = vIndex;
    async function reink() {
      if (passing) return;
      passing = true;
      while (true) {
        const want = variantInks(target);
        if (want.b !== shown.b) { const t = target; shown = { ...shown, b: want.b, ...misreg() }; await pass(shown, () => { root.style.setProperty('--ink-b-now', want.b); note(t); }); continue; }
        if (want.a !== shown.a) { const t = target; shown = { ...shown, a: want.a }; await pass(shown, () => { root.style.setProperty('--ink-a-now', want.a); note(t); }); continue; }
        break;
      }
      passing = false;
    }
    const inknote = root.querySelector('.ip-inknote');
    const note = (i) => { if (inknote && radios[i]) { const t = inknote.dataset[token('--p-note') || 'inks'] || '', v = radios[i].dataset; inknote.textContent = t.replace(/\{(\w+)\}/g, (m, k) => v[k] || ''); } };
    function setVariant(i) {
      vIndex = i; target = i;
      if (!started || reduce.matches) {
        note(i);
        root.style.setProperty('--ink-a-now', variantInks(i).a);
        root.style.setProperty('--ink-b-now', variantInks(i).b);
      }
      if (!started) { shown = { ...variantInks(i), ...misreg() }; return; }
      reink();
    }

    function setOpen(v, pin = pinned) {
      pinned = pin;
      if (open === v) { syncUi(); return; }
      open = v;
      sheet.classList.toggle('is-open', v);
      if (!v) setActive('');
      syncUi();
    }
    function syncUi() {
      if (toggle) toggle.setAttribute('aria-pressed', String(open));
      if (caption) caption.textContent = open ? caption.dataset.open : caption.dataset.closed;
    }
    function setActive(id) {
      active = id || '';
      sheet.dataset.active = active;
      applyActive(host);
      rows.forEach((r) => r.setAttribute('aria-current', String(r.dataset.part === active)));
    }
    const fine = (e) => e.pointerType === 'mouse' || e.pointerType === 'pen';
    const partOf = (t) => (t && t.closest ? t.closest('.ip-part') : null);

    // Hover never changes the view (that belongs to the switch and to clicks): it only finds a part,
    // in the assembled or the exploded drawing, and lights its row.
    on(sheet, 'pointerenter', (e) => { if (fine(e)) clearTimeout(closeT); });
    on(sheet, 'pointerleave', (e) => { if (!fine(e)) return; if (!open) setActive(''); else if (!pinned) closeT = later(() => setOpen(false), 260); });
    on(sheet, 'pointermove', (e) => {
      if (!fine(e)) return;
      const p = partOf(e.target);
      if (p && p.dataset.part !== active) setActive(p.dataset.part);
      else if (!p && active && !pinned) setActive('');
    });
    on(sheet, 'click', (e) => {
      const p = partOf(e.target);
      if (p && !(open && p.dataset.part === active && pinned)) { setOpen(true, true); setActive(p.dataset.part); }
      else setOpen(!open, !open);
    });
    if (toggle) on(toggle, 'click', () => setOpen(!open, !open));
    rows.forEach((r, i) => {
      on(r, 'pointerenter', (e) => { if (!fine(e)) return; clearTimeout(closeT); setOpen(true); setActive(r.dataset.part); });
      on(r, 'pointerleave', (e) => { if (!fine(e) || pinned) return; closeT = later(() => setOpen(false), 260); });
      on(r, 'focus', () => { clearTimeout(closeT); setOpen(true, pinned); setActive(r.dataset.part); });
      on(r, 'click', () => { setOpen(true, true); setActive(r.dataset.part); });
      on(r, 'keydown', (e) => {
        const go = (j) => { e.preventDefault(); rows[(j + rows.length) % rows.length].focus(); };
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') go(i + 1);
        else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') go(i - 1);
        else if (e.key === 'Home') go(0);
        else if (e.key === 'End') go(rows.length - 1);
      });
    });
    on(root, 'keydown', (e) => { if (e.key === 'Escape' && open) { setOpen(false, false); } });
    on(root, 'focusout', (e) => { if (!pinned && !root.contains(e.relatedTarget) ) setOpen(false); });
    radios.forEach((r, i) => on(r, 'change', () => r.checked && setVariant(i)));

    // First paint: lines only, waiting for the first visibility; reduced motion prints the final state at once.
    setVariant(vIndex);
    if (reduce.matches) { started = true; pass(shown); }
    else { sheet.classList.add('is-pending'); current = mount(makeStage(shown, 'lines')); }

    function start() {
      if (started) return;
      started = true;
      sheet.classList.add('is-drawing');
      const draw = parseFloat(token('--p-draw-ms')) || 900;
      later(() => { passing = true; pass(shown).then(() => { passing = false; reink(); }); }, draw + 260);
      later(() => sheet.classList.remove('is-pending', 'is-drawing'), draw + 420);
    }
    const io = new IntersectionObserver(([e]) => { if (e && e.isIntersecting && e.boundingClientRect.width > 0 && !document.hidden) start(); });
    io.observe(sheet);
    on(document, 'visibilitychange', () => { if (!document.hidden && !started) { const r = sheet.getBoundingClientRect(); if (r.width && r.bottom > 0 && r.top < innerHeight) start(); } });
    const ro = new ResizeObserver(() => { /* layout is all percentages; nothing to re-measure */ });
    ro.observe(sheet);

    return {
      open: (v = true) => setOpen(v, v),
      select: (id) => { setOpen(true, true); setActive(id); },
      variant: (i) => { if (radios[i]) radios[i].checked = true; setVariant(i); },
      destroy() {
        ac.abort(); io.disconnect(); ro.disconnect();
        timers.forEach(clearTimeout); timers.clear(); clearTimeout(closeT);
        anims.forEach((a) => a.cancel()); anims.clear(); frames.forEach(cancelAnimationFrame); frames.clear();
        host.innerHTML = ''; platen.remove();
        sheet.classList.remove('is-open', 'is-pending', 'is-drawing');
      },
    };
  };
})();

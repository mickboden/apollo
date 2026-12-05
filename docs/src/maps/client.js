(() => {
const NS = 'http://www.w3.org/2000/svg';
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isPhone = () => innerWidth < 760;

// ---------- geometry ----------
function rectIn(el, root) {
  const a = el.getBoundingClientRect(), b = root.getBoundingClientRect();
  const l = a.left - b.left, t = a.top - b.top;
  return { l, t, r: l + a.width, b: t + a.height, w: a.width, h: a.height, cx: l + a.width / 2, cy: t + a.height / 2 };
}
// orthogonal polyline with rounded corners
function d(pts, rad = 9) {
  const p = pts.filter((q, i) => i === 0 || Math.abs(q[0] - pts[i - 1][0]) > .5 || Math.abs(q[1] - pts[i - 1][1]) > .5);
  let s = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 1; i < p.length; i++) {
    const [x, y] = p[i];
    if (i < p.length - 1) {
      const [px, py] = p[i - 1], [nx, ny] = p[i + 1];
      const r1 = Math.min(rad, Math.hypot(x - px, y - py) / 2), r2 = Math.min(rad, Math.hypot(nx - x, ny - y) / 2), r = Math.min(r1, r2);
      const ax = x - Math.sign(x - px) * r, ay = y - Math.sign(y - py) * r;
      const bx = x + Math.sign(nx - x) * r, by = y + Math.sign(ny - y) * r;
      s += ` L${ax} ${ay} Q${x} ${y} ${bx} ${by}`;
    } else s += ` L${x} ${y}`;
  }
  return s;
}
function mk(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent && parent.appendChild(e); return e; }

function canvas(root) {
  root.querySelectorAll(':scope > svg.edges, :scope > .elbl').forEach((e) => e.remove());
  const svg = mk('svg', { class: 'edges', width: root.clientWidth, height: root.clientHeight, 'aria-hidden': 'true' });
  const defs = mk('defs', {}, svg);
  for (const [id, col] of [['ink', '#141416'], ['auto', '#2446D8'], ['human', '#E2531E'], ['feed', '#8D8D93']]) {
    const m = mk('marker', { id: 'ah-' + id + '-' + root.id, viewBox: '0 0 10 10', refX: 8.6, refY: 5, markerWidth: 9, markerHeight: 9, markerUnits: 'userSpaceOnUse', orient: 'auto-start-reverse' }, defs);
    mk('path', { d: 'M1.5 1.2 8.6 5 1.5 8.8', fill: 'none', stroke: col, 'stroke-width': 1.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, m);
  }
  root.prepend(svg);
  const api = {
    svg,
    line(pts, tone = 'ink', o = {}) {
      const cls = 'e' + (tone === 'ink' ? '' : ' ' + tone) + (o.dash ? ' dash' : '') + (o.trace ? ' trace' : '');
      const p = mk('path', { d: d(pts, o.rad ?? 9), class: cls }, svg);
      if (o.arrow !== false) p.setAttribute(o.start ? 'marker-start' : 'marker-end', `url(#ah-${tone}-${root.id})`);
      return p;
    },
    dot(x, y, tone = 'ink', r = 2.6) { mk('circle', { cx: x, cy: y, r, class: 'jn', fill: { ink: '#141416', auto: '#2446D8', human: '#E2531E', feed: '#8D8D93' }[tone] }, svg); },
    label(html, x, y, cls = '', align = 'l', maxw) {
      const e = document.createElement('div'); e.className = 'elbl ' + cls; e.innerHTML = html;
      if (maxw) { e.style.maxWidth = maxw + 'px'; e.style.whiteSpace = 'normal'; }
      root.appendChild(e);
      const w = e.offsetWidth, h = e.offsetHeight;
      let L = x, T = y;
      if (align === 'r') L = x - w; else if (align === 'c') L = x - w / 2;
      if (align === 'cb') { L = x - w / 2; T = y - h; }
      if (align === 'rb') { L = x - w; T = y - h; }
      if (align === 'lm') T = y - h / 2;
      if (align === 'rm') { L = x - w; T = y - h / 2; }
      e.style.left = L + 'px'; e.style.top = T + 'px';
      return e;
    },
  };
  return api;
}

// ---------- map 1 ----------
function drawM1() {
  const root = document.getElementById('m1'); if (!root) return;
  const C = canvas(root), phone = isPhone();
  const rows = [...root.querySelectorAll('.row')];
  const R = (el) => rectIn(el, root);
  const nodeOf = (row) => row.querySelector(':scope > .n');
  // spine
  rows.forEach((row, i) => {
    const a = R(nodeOf(row));
    const nx = rows[i + 1];
    if (nx) {
      const b = R(nodeOf(nx));
      const x = phone ? a.l + 18 : a.cx;
      C.line([[x, a.b], [x, b.t]], 'ink');
      if (!phone && row.dataset.next) {
        // keep the label inside the gap between the spine and the fans' connector lane
        const lane = Math.min(...[row, nx].map((r) => R(r.querySelector('.fan')).l + 28));
        C.label(row.dataset.next, x + 12, (a.b + b.t) / 2, 'bg', 'lm', Math.max(90, lane - x - 22));
      }
    }
    // fan connectors
    const fan = row.querySelector('.fan');
    const items = [...fan.querySelectorAll(':scope > [data-tick]')];
    if (!items.length) return;
    const fr = R(fan);
    const feed = row.hasAttribute('data-in');
    const tone = feed ? 'feed' : 'ink';
    if (!phone) {
      const y0 = a.t + Math.min(30, a.h / 2);
      const lefts = items.map((it) => ({ it, r: R(it) })).filter((o) => o.r.l - fr.l < 70 + 56 && !o.it.hasAttribute('data-self'));
      const xb = fr.l + 28;
      lefts.forEach(({ it, r }) => {
        const off = it.classList.contains('ann') ? 30 : 26; // annotation lines: the first text line
        const yt = Math.max(r.t + Math.min(off, r.h / 2), y0);
        const ty = Math.abs(yt - y0) < 3 ? y0 : r.t + Math.min(off, r.h / 2);
        const pts = Math.abs(ty - y0) < 3 ? [[a.r, y0], [r.l, y0]] : [[a.r, y0], [xb, y0], [xb, ty], [r.l, ty]];
        const p = C.line(feed ? pts.slice().reverse() : pts, tone);
        if (feed) p.classList.add('feed');
      });
    } else {
      const x = a.l + 18;
      if (!nx) { const ys = items.map((it) => { const r = R(it); return r.t + Math.min(it.classList.contains('ann') ? 30 : 20, r.h / 2); }); C.line([[x, a.b], [x, Math.max(...ys)]], 'ink', { arrow: false }); }
      items.filter((it) => !it.hasAttribute('data-self')).forEach((it) => {
        const r = R(it); const y = r.t + Math.min(it.classList.contains('ann') ? 30 : 20, r.h / 2);
        const pts = [[x, y], [r.l, y]];
        const p = C.line(feed ? pts.slice().reverse() : pts, tone, { rad: 0 });
        if (feed) p.classList.add('feed');
        C.dot(x, y, 'ink', 2.2);
      });
    }
  });
  // signature move self-loop, fed from the library
  const self = root.querySelector('[data-self] .n');
  const lib = document.getElementById('st-library');
  if (self && lib) {
    const a = R(lib), b = R(self);
    if (b.l > a.r) { const y = b.t + Math.min(30, b.h / 2); C.line([[a.r, y], [b.l, y]], 'ink'); C.label('best fit', (a.r + b.l) / 2, y - 5, 'c', 'cb'); }
    else if (b.t > a.b) { const x = b.l + 34; C.line([[x, a.b], [x, b.t]], 'ink'); C.label('best fit', x + 10, (a.b + b.t) / 2, '', 'lm'); }
  }
  const comp = document.getElementById('r4');
  if (self && lib && comp && !phone) {
    // the finished move goes back into Compose: under the library, up the connector lane, into the box
    const a = R(lib), b = R(self), c = R(comp), yb = Math.max(a.b, b.b, c.b) + 13, xl = (c.r + a.l) / 2 + 6, ye = c.b - 18;
    if (b.l > a.r) {
      C.line([[b.cx, b.b], [b.cx, yb], [xl, yb], [xl, ye], [c.r, ye]], 'ink', { rad: 7 });
      C.label('joins the page at 5', (a.r + b.l) / 2, yb - 3, 'c', 'cb');
    }
  }
  if (self) {
    const s = R(self); const x = s.r, y1 = s.t + 14, y2 = s.b - 14, o = phone ? 14 : 22;
    C.line([[x, y2], [x + o, y2], [x + o, y1], [x, y1]], 'auto', { trace: true, rad: 7 });
    if (!phone) {
      const e = C.label('rebuilt until 5', x + o + 6, (y1 + y2) / 2, 'auto', 'lm');
      const room = root.closest('.panel').getBoundingClientRect().right - root.getBoundingClientRect().left - 10;
      if (e.offsetLeft + e.offsetWidth > room) { e.style.top = (s.b + 5) + 'px'; let L = Math.max(s.cx + 8, x + o - e.offsetWidth); if (L + e.offsetWidth > room) { e.textContent = 'until 5'; L = Math.max(s.cx + 8, x + o - e.offsetWidth); } e.style.left = L + 'px'; } // no room at the side: under the loop, right-aligned
    }
  }
  // loops in the gutter
  const first = R(nodeOf(rows[0]));
  const gut = first.l; // spine column left edge
  if (phone) return; // phone: the inline loop notes carry the loops
  const step = Math.min(20, gut * 0.085);
  const chX = [0, 1, 2, 3].map((i) => gut * 0.05 + i * step);
  const byRow = Object.fromEntries(rows.map((r) => [r.dataset.row, R(nodeOf(r))]));
  const drawn = {};
  for (const L of LOOPS) {
    const f = byRow[L.from], t = byRow[L.to], x = chX[L.ch];
    const yf = L.at < 0 ? f.b + L.at : f.t + L.at, yt = t.t + (phone ? (L.inY ? L.inY - 4 : 16) : (L.inY ?? 20));
    C.line([[f.l, yf], [x, yf], [x, yt], [t.l, yt]], L.tone, { trace: true, rad: phone ? 5 : 10, dash: L.dash });
    const key = L.ch + ':' + L.to;
    if (drawn[key]) C.dot(x, yf, L.tone, 2.8); drawn[key] = 1;
    C.dot(f.l, yf, L.tone, 2.4);
    if (!phone) C.label(`<b>${L.title}</b><span>${L.sub}</span>`, f.l - 12, L.below ? yf + 5 : yf - 5, 'loop ' + L.tone, L.below ? 'r' : 'rb', f.l - x - 22);
  }
}
const LOOPS = [
  { from: 'r8', to: 'r3', ch: 0, at: 38, tone: 'auto', title: 'learn, for the next job', sub: 'ratings → profile' },
  { from: 'r7', to: 'r4', ch: 1, at: -16, tone: 'auto', title: 'weak join', sub: 'from sections' },
  { from: 'r7', to: 'r5', ch: 2, at: 26, inY: 16, tone: 'auto', title: 'polish loop', sub: 'top 3 flaws, once' },
  { from: 'r6', to: 'r5', ch: 3, at: 40, inY: 36, tone: 'auto', title: 'fix loop', sub: 'gate fails, ≤ 2' },
];

// ---------- map 2 ----------
function drawM2() {
  const root = document.getElementById('m2'); if (!root) return;
  const C = canvas(root), phone = isPhone();
  const R = (id) => rectIn(document.getElementById(id), root);
  const n = Object.fromEntries(['cases', 'runs', 'prefill', 'rate', 'score', 'calib', 'fixes', 'tests', 'merge', 'next', 'scout', 'fbuild', 'fjudge', 'admit', 'lib', 'princ', 'spot', 'fac'].map((k) => [k, R(k)]));
  const H = (a, b, lab, tone = 'ink', o = {}) => { // horizontal, a left/right of b
    const ltr = a.cx < b.cx; const x1 = ltr ? a.r : a.l, x2 = ltr ? b.l : b.r;
    const y = o.y ?? Math.min(a.t + 30, a.cy);
    C.line([[x1, y], [x2, y]], tone, o);
    if (lab) {
      const e = C.label(lab, (x1 + x2) / 2, y - 5, 'c ' + (tone === 'ink' ? '' : tone), 'cb');
      if (e.offsetWidth > Math.abs(x2 - x1) - 14) e.remove(); // no room: the nodes say it
    }
  };
  const V = (a, b, lab, tone = 'ink', o = {}) => {
    const down = a.cy < b.cy; const y1 = down ? a.b : a.t, y2 = down ? b.t : b.b;
    const x = o.x ?? (phone ? a.l + 22 : a.cx);
    C.line([[x, y1], [x, y2]], tone, o);
    if (lab) {
      const e = C.label(lab, x + 10, (y1 + y2) / 2, 'bg ' + (tone === 'ink' ? '' : tone), 'lm', o.maxw);
      if (o.side === 'l' || e.offsetLeft + e.offsetWidth > root.clientWidth + (o.slack ?? 8)) e.style.left = (x - 10 - e.offsetWidth) + 'px'; // flip left at the panel edge
    }
  };
  if (!phone) {
    // black = forward, orange = needs the owner, blue = loop or feedback, grey dashed = reads from
    H(n.cases, n.runs, 'both arms');
    H(n.runs, n.prefill, 'blinded');
    H(n.prefill, n.rate, 'judge’s scores');
    H(n.rate, n.score, 'pasted back', 'human');
    const yb = n.calib.t + Math.min(30, n.calib.h / 2);
    V(n.score, n.calib, 'judge vs owner', 'ink', { slack: 26, maxw: Math.max(60, root.clientWidth + 26 - n.score.cx - 12) });
    H(n.calib, n.fixes, 'misses', 'ink', { y: yb });
    H(n.fixes, n.tests, 'on a branch', 'ink', { y: yb });
    H(n.tests, n.merge, 'green', 'ink', { y: yb });
    H(n.merge, n.next, 'merged', 'human', { y: yb });
    V(n.next, n.cases, 'next round', 'auto', { x: n.next.cx, trace: true });
    // calibration feeds the next round's judges: up from Calibrate, across the gap, into Prefill
    const cx0 = n.calib.l + 24, gy = (n.prefill.b + n.calib.t) / 2;
    C.line([[cx0, n.calib.t], [cx0, gy], [n.prefill.cx, gy], [n.prefill.cx, n.prefill.b]], 'auto', { trace: true });
    const runC = cx0 - n.prefill.cx - 20;
    for (const t of ['calibration → 03’s judges', 'calibration → judges', 'calibration']) {
      const lc = C.label(t, (cx0 + n.prefill.cx) / 2, gy - 5, 'c auto', 'cb');
      if (lc.offsetWidth <= runC) break; lc.remove();
    }
    // factory internals: one forward row
    const fy = n.scout.t + Math.min(30, n.scout.h / 2);
    H(n.scout, n.fbuild, '', 'ink', { y: fy });
    H(n.fbuild, n.fjudge, '', 'ink', { y: fy });
    H(n.fjudge, n.admit, 'scored 1–7', 'ink', { y: fy });
    H(n.admit, n.lib, 'admitted', 'ink', { y: fy });
    H(n.lib, n.princ, 'why it works', 'ink', { y: fy });
    const xa = n.admit.cx - 22, xb = n.admit.cx + 22;
    C.line([[xa, n.admit.b], [xa, n.spot.t]], 'human');
    C.line([[xb, n.spot.t], [xb, n.admit.b]], 'human', { trace: true });
    const ym = (n.admit.b + n.spot.t) / 2;
    const sl = C.label('sample of 5', xa - 8, ym, 'human', 'rm');
    const tl = C.label('new bars', xb + 8, ym, 'human', 'lm');
    if (tl.offsetLeft + tl.offsetWidth > n.fac.r - 6) { tl.remove(); sl.remove(); C.label('sample of 5<br>new bars', xa - 8, ym, 'human stk', 'rm'); }
    // the next run's moves go to the scout queue: straight down into the band
    const sx = Math.max(n.next.l, n.scout.l) + 28;
    C.line([[sx, n.next.b], [sx, n.scout.t]], 'ink');
    C.label('moves from real jobs', sx + 10, n.fac.t + 14, 'bg', 'lm');
    // library and principles.md are read by the next run: one dashed return into its foot
    const ry = n.fac.t - 30, rx = n.next.r - 28;
    C.line([[n.princ.cx, n.princ.t], [n.princ.cx, ry], [rx, ry], [rx, n.next.b]], 'feed', { dash: true });
    C.label('read by the next run', (n.princ.cx + rx) / 2, ry - 5, 'c', 'cb');
  } else {
    // phone: one straight column; loops back are notes on their nodes, not rails at the screen edge
    const seq = ['cases', 'runs', 'prefill', 'rate', 'score', 'calib', 'fixes', 'tests', 'merge', 'next'];
    const labs = ['both arms', 'blinded', 'judge’s scores', 'pasted back', 'judge vs owner', 'misses', 'on a branch', 'green', 'merged'];
    seq.slice(0, -1).forEach((k, i) => V(n[k], n[seq[i + 1]], labs[i], ['rate', 'merge'].includes(k) ? 'human' : 'ink'));
    V(n.next, n.scout, '', 'ink', { x: n.next.l + 22 });
    C.label('moves from real jobs', n.next.l + 32, (n.next.b + n.fac.t) / 2, 'bg', 'lm');
    const fseq = ['scout', 'fbuild', 'fjudge', 'admit', 'lib', 'princ'];
    const flab = ['', '', 'scored 1–7', 'admitted', 'why it works'];
    fseq.slice(0, -1).forEach((k, i) => V(n[k], n[fseq[i + 1]], flab[i], 'ink'));
    // spot checks branch off Auto-admit down the right margin
    const xs = n.admit.r + 7;
    C.line([[n.admit.r, n.admit.t + 18], [xs, n.admit.t + 18], [xs, n.spot.t + 18], [n.spot.r, n.spot.t + 18]], 'human', { rad: 5 });
  }
}

// ---------- trace once on view ----------
const seen = new WeakSet();
function trace(root) {
  if (reduce || seen.has(root) || document.body.classList.contains('has-sel')) return;
  seen.add(root);
  root.querySelectorAll('path.trace').forEach((p, i) => {
    const L = p.getTotalLength(); const dash = p.classList.contains('dash');
    if (dash) { p.style.opacity = 0; p.style.transition = `opacity .35s ease ${0.1 + i * 0.05}s`; requestAnimationFrame(() => requestAnimationFrame(() => (p.style.opacity = 1))); return; }
    const mk = p.getAttribute('marker-end'), ms = p.getAttribute('marker-start');
    p.removeAttribute('marker-end'); p.removeAttribute('marker-start'); // arrowheads arrive with their line
    p.style.strokeDasharray = L; p.style.strokeDashoffset = L;
    p.getBoundingClientRect();
    p.style.transition = `stroke-dashoffset .5s cubic-bezier(.45,.05,.2,1) ${0.1 + i * 0.06}s`;
    requestAnimationFrame(() => (p.style.strokeDashoffset = 0));
    p.addEventListener('transitionend', () => { p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; mk && p.setAttribute('marker-end', mk); ms && p.setAttribute('marker-start', ms); }, { once: true });
  });
}
const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { trace(e.target); io.unobserve(e.target); } }), { threshold: 0.25 }) : null;

// ---------- the 40 minutes, time-true: each step fills over its own minutes ----------
const MS_PER_MIN = 100, TOTAL = 40;
let runId = 0, hideT = 0;
function setRun(m) {
  const rows = [...document.querySelectorAll('#m1 .row')];
  let stage = '';
  rows.forEach((row, i) => {
    const n = row.querySelector(':scope > .n');
    if (!i) { n.classList.toggle('lit', m > 0); return; }
    const a = +row.dataset.a, b = +row.dataset.b, p = Math.max(0, Math.min(1, (m - a) / (b - a)));
    n.style.setProperty('--f', p.toFixed(4));
    const now = m >= a && m < b; if (now) stage = row.dataset.stage;
    n.classList.toggle('now', now); n.classList.toggle('lit', p >= 1);
  });
  return stage || (m >= TOTAL ? 'Hand over' : '');
}
function runClock() {
  const clock = document.getElementById('clock'); if (!clock) return;
  if (reduce) { setRun(TOTAL); return; }
  const id = ++runId; clearTimeout(hideT);
  const cm = document.getElementById('cmin'), cs = document.getElementById('cstage'), cb = document.getElementById('cbar');
  clock.classList.add('on');
  const t0 = performance.now();
  const tick = (t) => {
    if (id !== runId) return;
    const m = Math.min(TOTAL, (t - t0) / MS_PER_MIN);
    const st = setRun(m);
    cm.textContent = Math.floor(m); cs.textContent = m >= TOTAL ? 'done' : st; cb.style.width = (m / TOTAL * 100) + '%';
    if (m < TOTAL) requestAnimationFrame(tick);
    else { document.querySelectorAll('#m1 .n.now').forEach((e) => e.classList.remove('now')); hideT = setTimeout(() => clock.classList.remove('on'), 1200); }
  };
  requestAnimationFrame(tick);
}
function armClock() {
  const play = document.getElementById('play');
  play && play.addEventListener('click', (e) => { e.stopPropagation(); runClock(); });
  if (reduce) { setRun(TOTAL); return; }
  const tgt = document.getElementById('r2'); if (!tgt) return;
  if (!('IntersectionObserver' in window)) { setRun(TOTAL); return; }
  const o = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { o.disconnect(); runClock(); } }), { threshold: 0.6 });
  o.observe(tgt);
}

// ---------- time view: plan labels inside when they fit, else outside on staggered leaders ----------
function fitPlan() {
  const bar = document.querySelector('.pbar'); if (!bar || !bar.offsetWidth) return;
  const track = bar.parentElement;
  const out = [];
  bar.querySelectorAll('.seg').forEach((seg) => {
    seg.classList.remove('fn', 'fo');
    const si = seg.querySelector('.si'), room = seg.clientWidth;
    if (si.offsetWidth > room) { seg.classList.add('fn'); if (si.offsetWidth > room) { seg.classList.add('fo'); out.push(seg); } }
  });
  // steps too narrow for their name are grouped under one bracket with one caption: one tier, no leaders
  track.querySelectorAll('.sgrp').forEach((e) => e.remove());
  const groups = [];
  out.forEach((seg) => { const g = groups[groups.length - 1]; if (g && g[g.length - 1].nextElementSibling?.nextElementSibling === seg) g.push(seg); else groups.push([seg]); });
  let lastR = -1e9, tiers = 0;
  groups.forEach((g) => {
    const x0 = g[0].offsetLeft, x1 = g[g.length - 1].offsetLeft + g[g.length - 1].offsetWidth;
    const lab = document.createElement('span'); lab.className = 'sgrp';
    lab.innerHTML = `<i style="width:${x1 - x0}px"></i><span>${g.map((seg) => track.querySelector(`.sout[data-n="${seg.dataset.n}"]`).innerHTML).join('<em> · </em>')}</span>`;
    track.appendChild(lab);
    const tier = x0 < lastR + 12 ? 1 : 0; tiers = Math.max(tiers, tier);
    lab.style.left = x0 + 'px'; lab.style.top = (30 + tier * 17) + 'px';
    lastR = x0 + lab.querySelector('span').offsetWidth;
  });
  track.style.minHeight = (26 + (groups.length ? 24 + tiers * 17 : 0)) + 'px';
}
function drawAll() { fitPlan(); drawM1(); drawM2(); placeInsp(); }
let raf = 0, lastW = 0;
function schedule() { cancelAnimationFrame(raf); raf = requestAnimationFrame(drawAll); }
function start() {
  drawAll();
  lastW = innerWidth;
  ['m1', 'm2'].forEach((id) => { const el = document.getElementById(id); if (el && io) io.observe(el); });
  if ('ResizeObserver' in window) { const ro = new ResizeObserver(schedule); ['m1', 'm2'].forEach((id) => { const el = document.getElementById(id); el && ro.observe(el); }); const pb = document.querySelector('.pbar'); pb && ro.observe(pb); }
  addEventListener('resize', schedule);
  armClock();
}
(document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(start);
if (document.readyState !== 'loading') {} 

// ---------- inspector: a popover beside the clicked box (a bottom sheet on phones) ----------
const insp = document.getElementById('insp');
let cur = null;
function placeInsp() {
  if (!cur || !insp.classList.contains('open')) return;
  insp.classList.remove('side-r', 'side-l', 'side-b');
  if (isPhone()) { insp.style.left = insp.style.top = ''; return; }
  const r = cur.getBoundingClientRect(), W = document.documentElement.clientWidth, gap = 14, m = 12;
  const w = insp.offsetWidth, h = insp.offsetHeight, sx = scrollX, sy = scrollY;
  let side, L, T;
  if (r.right + gap + w <= W - m) { side = 'r'; L = r.right + gap; }
  else if (r.left - gap - w >= m) { side = 'l'; L = r.left - gap - w; }
  else side = 'b';
  if (side === 'b') {
    L = Math.min(Math.max(m, r.left + r.width / 2 - w / 2), W - m - w); T = r.bottom + gap;
    insp.style.setProperty('--px', Math.min(Math.max(16, r.left + r.width / 2 - L - 6), w - 28) + 'px');
  } else {
    // top aligned with the box, kept inside the viewport where possible
    T = Math.max(m, Math.min(r.top - 6, innerHeight - m - h));
    if (T + h < r.top + 20) T = r.top - 6;
    insp.style.setProperty('--py', Math.min(Math.max(14, r.top + Math.min(22, r.height / 2) - T - 6), h - 28) + 'px');
  }
  insp.classList.add('side-' + side);
  insp.style.left = (L + sx) + 'px'; insp.style.top = (T + sy) + 'px';
}
// commands and file names read as code, so a sentence that starts with one does not look broken
const code = (s) => s.replace(/(cli\.mjs [a-z-]+(?: &lt;type&gt;)?|patterns (?:pick|scout|verify)(?: --move)?|progress verify|rater\.mjs score|npm test|cli\.mjs privacy|\b[\w./-]+\.(?:mjs|json|jsonl|md)\b|\.design\/progress\.json)/g, '<code>$1</code>').replace(/<code>(<code>)?([^<]*)(<\/code>)?<\/code>/g, '<code>$2</code>');
function openInsp(id, el) {
  const v = INSPECT[id]; if (!v) return;
  document.getElementById('ik').textContent = v.kind;
  document.getElementById('it').textContent = v.title;
  document.getElementById('is').textContent = v.sub;
  document.getElementById('il').innerHTML = v.detail.map((s) => `<li>${code(s.replace(/&/g, '&amp;').replace(/</g, '&lt;'))}</li>`).join('');
  document.getElementById('isrc').textContent = 'Source\u00a0· ' + v.src.replace(/ · /g, '\u00a0· ').replace(/ §/g, '\u00a0§');
  cur && cur.classList.remove('sel'); cur = el; el.classList.add('sel');
  document.body.classList.add('has-sel');
  const was = insp.classList.contains('open');
  if (!was) insp.style.transition = 'none';
  insp.classList.add('open'); placeInsp();
  if (!was) { insp.classList.remove('open'); insp.getBoundingClientRect(); insp.style.transition = ''; insp.classList.add('open'); }
}
function closeInsp() { insp.classList.remove('open'); document.body.classList.remove('has-sel'); cur && cur.classList.remove('sel'); cur = null; }
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-d]');
  if (t) { if (cur === t) closeInsp(); else openInsp(t.dataset.d, t); return; }
  if (!e.target.closest('#insp')) closeInsp();
});
document.getElementById('ix').addEventListener('click', closeInsp);
// walk the steps of the same diagram without closing the detail
function stepInsp(d) {
  if (!cur) return;
  const list = [...(cur.closest('section') || document).querySelectorAll('[data-d]')].filter((e) => e.offsetParent);
  const nx = list[(list.indexOf(cur) + d + list.length) % list.length]; if (!nx) return;
  const r = nx.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) nx.scrollIntoView({ block: 'center' });
  openInsp(nx.dataset.d, nx);
}
document.getElementById('ipv').addEventListener('click', (e) => { e.stopPropagation(); stepInsp(-1); });
document.getElementById('inx').addEventListener('click', (e) => { e.stopPropagation(); stepInsp(1); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeInsp(); else if (cur && (e.key === 'ArrowRight' || e.key === 'ArrowDown')) { e.preventDefault(); stepInsp(1); } else if (cur && (e.key === 'ArrowLeft' || e.key === 'ArrowUp')) { e.preventDefault(); stepInsp(-1); } });
})();

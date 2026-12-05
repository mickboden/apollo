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
      lefts.forEach(({ r }) => {
        const yt = Math.max(r.t + Math.min(26, r.h / 2), y0);
        const ty = Math.abs(yt - y0) < 3 ? y0 : r.t + Math.min(26, r.h / 2);
        const pts = Math.abs(ty - y0) < 3 ? [[a.r, y0], [r.l, y0]] : [[a.r, y0], [xb, y0], [xb, ty], [r.l, ty]];
        const p = C.line(feed ? pts.slice().reverse() : pts, tone);
        if (feed) p.classList.add('feed');
      });
    } else {
      const x = a.l + 18;
      items.filter((it) => !it.hasAttribute('data-self')).forEach((it) => {
        const r = R(it); const y = r.t + Math.min(20, r.h / 2);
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
    else if (b.t > a.b) { const x = b.l + 34; C.line([[x, a.b], [x, b.t]], 'ink'); C.label('best fit', x + 10, (a.b + b.t) / 2, 'bg', 'lm'); }
  }
  if (self) {
    const s = R(self); const x = s.r, y1 = s.t + 14, y2 = s.b - 14, o = phone ? 14 : 22;
    C.line([[x, y2], [x + o, y2], [x + o, y1], [x, y1]], 'auto', { trace: true, rad: 7 });
    if (!phone) C.label('rebuilt until 5', x + o + 6, (y1 + y2) / 2, 'auto', 'lm');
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
    C.line([[f.l, yf], [x, yf], [x, yt], [t.l, yt]], L.tone, { trace: true, rad: phone ? 5 : 10 });
    const key = L.ch + ':' + L.to;
    if (drawn[key]) C.dot(x, yf, L.tone, 2.8); drawn[key] = 1;
    C.dot(f.l, yf, L.tone, 2.4);
    if (!phone) C.label(`<b>${L.title}</b><span>${L.sub}</span>`, f.l - 12, L.below ? yf + 5 : yf - 5, 'loop ' + L.tone, L.below ? 'r' : 'rb', f.l - x - 22);
  }
}
const LOOPS = [
  { from: 'r8', to: 'r3', ch: 0, at: 38, tone: 'human', title: 'learn', sub: 'ratings → a profile layer' },
  { from: 'r7', to: 'r4', ch: 1, at: -16, below: true, tone: 'auto', title: 'weak join', sub: 'rebuilt from sections' },
  { from: 'r7', to: 'r5', ch: 2, at: 26, inY: 16, tone: 'auto', title: 'polish loop', sub: 'top three flaws, once' },
  { from: 'r6', to: 'r5', ch: 3, at: 40, inY: 36, tone: 'auto', title: 'fix loop', sub: 'a gate fails, up to 2' },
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
    // blue = runs unattended, orange = needs the owner
    H(n.cases, n.runs, 'both arms', 'auto');
    H(n.runs, n.prefill, 'blinded', 'auto');
    H(n.prefill, n.rate, 'judge’s scores', 'auto');
    V(n.rate, n.score, 'pasted back', 'human', { slack: 26 });
    V(n.score, n.calib, 'judge vs owner', 'auto', { slack: 26 });
    const yb3 = n.calib.t + 44;
    H(n.calib, n.fixes, 'misses', 'auto', { y: yb3 });
    H(n.fixes, n.tests, 'on a branch', 'auto', { y: yb3 });
    H(n.tests, n.merge, 'green', 'auto', { y: yb3 });
    V(n.merge, n.next, 'merged', 'human');
    V(n.next, n.cases, 'next round', 'auto', { x: n.next.cx });
    // calibration feeds the next round's judges
    const gx = (Math.max(n.prefill.r, n.fac.r) + n.rate.l) / 2, gy = n.prefill.b + 26;
    const ys = n.calib.t + 12;
    C.line([[n.calib.l, ys], [gx, ys], [gx, gy], [n.prefill.cx, gy], [n.prefill.cx, n.prefill.b]], 'auto', { trace: true });
    C.label('calibration files → next round’s judges', n.prefill.cx - 4, gy + 6, 'auto', 'r');
    // factory internals
    H(n.scout, n.fbuild, '', 'auto');
    H(n.fbuild, n.fjudge, '', 'auto');
    V(n.fjudge, n.admit, 'scored 1–7', 'auto', { maxw: n.fac.r - n.fjudge.cx - 24 });
    H(n.admit, n.lib, 'admitted', 'auto', { y: n.lib.t + 30 });
    H(n.lib, n.princ, 'why it works', 'auto', { y: n.lib.t + 30 });
    const xa = n.admit.cx - 22, xb = n.admit.cx + 22;
    C.line([[xa, n.admit.b], [xa, n.spot.t]], 'human');
    C.line([[xb, n.spot.t], [xb, n.admit.b]], 'human', { trace: true });
    const ym = (n.admit.b + n.spot.t) / 2;
    C.label('sample of 5', xa - 8, ym, 'human', 'rm');
    const tl = C.label('new bars', xb + 8, ym, 'human', 'lm');
    if (tl.offsetLeft + tl.offsetWidth > n.fac.r - 6) { tl.remove(); C.label('sample of 5<br>new bars', xa - 8, ym, 'human stack', 'rm'); }
    // next run → scout queue: straight across when the rows allow it
    const sy = n.scout.t + 30;
    if (sy > n.next.t + 12 && sy < n.next.b - 12) C.line([[n.next.r, sy], [n.scout.l, sy]], 'auto');
    else { const gx = (n.next.r + n.fac.l) / 2; C.line([[n.next.r, n.next.t + 26], [gx, n.next.t + 26], [gx, sy], [n.scout.l, sy]], 'auto'); }
    // library and principles.md are read by the next run: one dashed return into its foot
    const rx = n.next.cx + Math.min(46, n.next.w / 4), yp = n.princ.t + 30;
    C.line([[n.princ.l, yp], [rx, yp], [rx, n.next.b]], 'feed');
    C.label('read by the next run', rx + 8, (n.next.b + yp) / 2, 'bg', 'lm');
  } else {
    const seq = ['cases', 'runs', 'prefill', 'rate', 'score', 'calib', 'fixes', 'tests', 'merge', 'next'];
    const labs = ['both arms', 'blinded', 'judge’s scores', 'pasted back', 'judge vs owner', 'misses', 'on a branch', 'green', 'merged'];
    seq.slice(0, -1).forEach((k, i) => V(n[k], n[seq[i + 1]], labs[i], ['rate', 'merge'].includes(k) ? 'human' : 'auto'));
    V(n.next, n.scout, '', 'auto', { x: n.next.l + 22 });
    ['scout', 'fbuild', 'fjudge', 'admit', 'spot'].forEach((k, i, a) => a[i + 1] && V(n[k], n[a[i + 1]], ['', '', 'scored 1–7', 'sample of 5'][i], k === 'admit' ? 'human' : 'auto'));
    V(n.lib, n.princ, 'why it works', 'auto');
    const x0 = n.cases.l - 22, x1 = n.cases.l - 11;
    // next round: next → cases
    C.line([[n.next.l, n.next.t + 18], [x0, n.next.t + 18], [x0, n.cases.t + 18], [n.cases.l, n.cases.t + 18]], 'auto', { rad: 5 });
    C.line([[n.calib.l, n.calib.t + 18], [x1, n.calib.t + 18], [x1, n.prefill.t + 30], [n.prefill.l, n.prefill.t + 30]], 'auto', { rad: 5, trace: true });
    // spot → admit, lib → principles, principles → next
    const fx = n.admit.l - 9;
    C.line([[n.spot.l, n.spot.cy], [fx, n.spot.cy], [fx, n.admit.t + 18], [n.admit.l, n.admit.t + 18]], 'human', { rad: 5, trace: true });
    const rx = n.admit.r + 8;
    C.line([[n.admit.r, n.admit.cy], [rx, n.admit.cy], [rx, n.lib.t + 18], [n.lib.r, n.lib.t + 18]], 'auto', { rad: 5 });
    C.label('admitted', rx - 6, (n.spot.b + n.lib.t) / 2, 'bg', 'r');
    C.line([[n.princ.l, n.princ.b - 16], [x0, n.princ.b - 16], [x0, n.next.b - 16], [n.next.l, n.next.b - 16]], 'feed', { rad: 5 });
  }
}

// ---------- trace once on view ----------
const seen = new WeakSet();
function trace(root) {
  if (reduce || seen.has(root)) return;
  seen.add(root);
  root.querySelectorAll('path.trace').forEach((p, i) => {
    const L = p.getTotalLength(); const dash = p.classList.contains('dash');
    if (dash) { p.style.opacity = 0; p.style.transition = `opacity .6s ease ${0.25 + i * 0.12}s`; requestAnimationFrame(() => requestAnimationFrame(() => (p.style.opacity = 1))); return; }
    const mk = p.getAttribute('marker-end'), ms = p.getAttribute('marker-start');
    p.removeAttribute('marker-end'); p.removeAttribute('marker-start'); // arrowheads arrive with their line
    p.style.strokeDasharray = L; p.style.strokeDashoffset = L;
    p.getBoundingClientRect();
    p.style.transition = `stroke-dashoffset 1.1s cubic-bezier(.45,.05,.2,1) ${0.2 + i * 0.14}s`;
    requestAnimationFrame(() => (p.style.strokeDashoffset = 0));
    p.addEventListener('transitionend', () => { p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; mk && p.setAttribute('marker-end', mk); ms && p.setAttribute('marker-start', ms); }, { once: true });
  });
}
const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { trace(e.target); io.unobserve(e.target); } }), { threshold: 0.25 }) : null;

function drawAll() { drawM1(); drawM2(); }
let raf = 0, lastW = 0;
function schedule() { cancelAnimationFrame(raf); raf = requestAnimationFrame(drawAll); }
function start() {
  drawAll();
  lastW = innerWidth;
  ['m1', 'm2'].forEach((id) => { const el = document.getElementById(id); if (el && io) io.observe(el); });
  if ('ResizeObserver' in window) { const ro = new ResizeObserver(schedule); ['m1', 'm2'].forEach((id) => { const el = document.getElementById(id); el && ro.observe(el); }); }
  addEventListener('resize', schedule);
}
(document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(start);
if (document.readyState !== 'loading') {} 

// ---------- inspector ----------
const insp = document.getElementById('insp');
let cur = null;
function openInsp(id, el) {
  const v = INSPECT[id]; if (!v) return;
  document.getElementById('ik').textContent = v.kind;
  document.getElementById('it').textContent = v.title;
  document.getElementById('is').textContent = v.sub;
  document.getElementById('il').innerHTML = v.detail.map((s) => `<li>${s.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</li>`).join('');
  document.getElementById('isrc').textContent = 'Source · ' + v.src;
  cur && cur.classList.remove('sel'); cur = el; el.classList.add('sel');
  insp.classList.add('open');
}
function closeInsp() { insp.classList.remove('open'); cur && cur.classList.remove('sel'); cur = null; }
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-d]');
  if (t) { if (cur === t) closeInsp(); else openInsp(t.dataset.d, t); return; }
  if (!e.target.closest('#insp')) closeInsp();
});
document.getElementById('ix').addEventListener('click', closeInsp);
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeInsp(); });
})();

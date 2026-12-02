// Hand-made toolkit (handmade.md): SVG pieces that read as made by hand instead of drawn by a vector
// tool. Round 5's painted poster "looks actually drawn" with these filters; round 6's notebook, drawn
// as clean CSS shapes and an even-width outline, "never looks like a real made object".
//   stroke: a hand-drawn line as a filled outline with pressure (thick in the middle, thin at the
//           ends), wobble along the way and a small overshoot, never an even `stroke-width`.
//   filters: paint (displaced edges, brush-drag streaks, pigment pooling at the rim), crayon (grain
//           holes), rough (an inked edge), stamp (a printed impression).

// Seeded noise so a stroke looks the same on every load.
const rng = (seed) => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };

// points: [[x, y], ...]. width: peak width in px. wobble: px off-true. Returns an SVG path `d`.
export function handStroke(points, { width = 3, wobble = 1.2, overshoot = 0.06, seed = 7, steps = 10 } = {}) {
  if (points.length < 2) throw new Error('a stroke needs at least two points');
  const r = rng(seed);
  // Overshoot past both ends, as a pen does.
  const [a, b] = [points[0], points[1]]; const [y, z] = [points[points.length - 2], points[points.length - 1]];
  const pts = [[a[0] - (b[0] - a[0]) * overshoot, a[1] - (b[1] - a[1]) * overshoot], ...points, [z[0] + (z[0] - y[0]) * overshoot, z[1] + (z[1] - y[1]) * overshoot]];
  // Catmull-Rom through the points, sampled.
  const path = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < steps; k++) {
      const t = k / steps, t2 = t * t, t3 = t2 * t;
      path.push([0, 1].map((j) => 0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  path.push(pts[pts.length - 1]);
  const n = path.length; const left = []; const right = [];
  // Taper by distance along the line, not by sample index (segments differ in length).
  const acc = [0]; for (let i = 1; i < n; i++) acc.push(acc[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const total = acc[n - 1] || 1;
  let drift = 0; let press = 0;
  for (let i = 0; i < n; i++) {
    const p = path[i], q = path[Math.min(n - 1, i + 1)], o = path[Math.max(0, i - 1)];
    const dx = q[0] - o[0], dy = q[1] - o[1]; const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len; const t = acc[i] / total;
    drift = drift * 0.85 + (r() - 0.5) * wobble * 0.6; // slow wander, not jitter
    press = press * 0.9 + (r() - 0.5) * 0.12; // pressure changes slowly along the line
    const pressure = Math.min(1, Math.sin(Math.PI * Math.min(1, Math.max(0, t))) * 2.2) ** 0.8 * Math.min(1.3, Math.max(0.55, 1 + press * 3));
    const w = Math.max(0.25, (width / 2) * pressure);
    left.push([p[0] + nx * (w + drift), p[1] + ny * (w + drift)]);
    right.push([p[0] - nx * (w - drift), p[1] - ny * (w - drift)]);
  }
  const f = (v) => +v.toFixed(1);
  return `M${left.map((p) => `${f(p[0])} ${f(p[1])}`).join(' L')} L${right.reverse().map((p) => `${f(p[0])} ${f(p[1])}`).join(' L')} Z`;
}

// The round-5 filter set, parameterised. `ink` is the darker pigment that pools at edges and drags in
// streaks (take it from the palette, not black).
export function handFilters({ ink = '#1F2347', seed = 3 } = {}) {
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <filter id="paint" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="2" seed="${seed}" result="w1"/>
    <feDisplacementMap in="SourceGraphic" in2="w1" scale="14" xChannelSelector="R" yChannelSelector="G" result="d1"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.11" numOctaves="2" seed="${seed + 5}" result="w2"/>
    <feDisplacementMap in="d1" in2="w2" scale="5" xChannelSelector="R" yChannelSelector="G" result="d2"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.004 0.07" numOctaves="3" seed="${seed + 2}" result="s1"/>
    <feColorMatrix in="s1" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  2.6 0 0 0 -1.25" result="drag"/>
    <feFlood flood-color="${ink}" flood-opacity=".2"/><feComposite in2="drag" operator="in"/><feComposite in2="d2" operator="in" result="streaks"/>
    <feMorphology in="d2" operator="erode" radius="1.6" result="er"/><feComposite in="d2" in2="er" operator="out" result="ring"/>
    <feFlood flood-color="${ink}" flood-opacity=".35"/><feComposite in2="ring" operator="in" result="edge"/>
    <feMerge><feMergeNode in="d2"/><feMergeNode in="streaks"/><feMergeNode in="edge"/></feMerge>
  </filter>
  <filter id="crayon" x="-10%" y="-10%" width="120%" height="120%">
    <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="1" seed="${seed + 1}" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  4 0 0 0 -1.3" result="holes"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="1" seed="${seed + 6}" result="w"/>
    <feDisplacementMap in="SourceGraphic" in2="w" scale="4" xChannelSelector="R" yChannelSelector="G" result="d"/>
    <feComposite in="d" in2="holes" operator="in"/>
  </filter>
  <filter id="rough" x="-4%" y="-10%" width="108%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="${seed + 11}" result="w"/><feDisplacementMap in="SourceGraphic" in2="w" scale="6" xChannelSelector="R" yChannelSelector="G"/></filter>
  <filter id="stamp" x="-8%" y="-8%" width="116%" height="116%">
    <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="${seed - 1 || 2}" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  5 0 0 0 -1.6" result="holes"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="1" seed="${seed + 9}" result="w"/>
    <feDisplacementMap in="SourceGraphic" in2="w" scale="2.5" xChannelSelector="R" yChannelSelector="G" result="d"/>
    <feComposite in="d" in2="holes" operator="in"/>
  </filter>
</defs></svg>`;
}

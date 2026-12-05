// hero-3d-objects · two to five real 3D objects open a page: they fly in, float with spring physics,
// collide softly, answer the pointer (push, flick, spin) and cast one soft contact shadow on the page.
// Load as a classic <script src="pattern.js" defer> after an import map for 'three' and 'three/addons/'.
// It exposes one global (the gallery inlines this file):
//   const { createObjectStage, vessel, profileFrom, makeMaterial } = window.Hero3DObjects  (or wait for 'hero3d:ready')
//   const stage = createObjectStage(canvas, { objects: [...], layout: (w, h) => [...] });
// objects: [{ build: (THREE) => BufferGeometry, material: { kind: 'glaze'|'metal'|'matte', ... }, label }]
// layout(w, h) → per object { x, y (centre, CSS px from the canvas box's top-left), size (height px),
//   z (px toward the viewer; keep ≥ half the object's width so it floats above the page), tilt: [rx, rz], spin (rad/s), hidden }.
// Options (defaults below): arriveFrom [x, y] in box fractions (a layout item's own `from` wins), arriveDelay/arriveStagger ms, startAt
// (share of the canvas visible before the arrival plays), drift px, pointer, scroll, shadow, light, toneMapping.
// The stage sizes itself from its box (ResizeObserver; never at 0×0), builds materials and compiles
// shaders off the opening's critical path, starts on first visibility, pauses off screen and renders
// one still frame under prefers-reduced-motion.
// Timing: three.js is only loaded and evaluated `data-start` ms after the first paint (default 2000), so its
// parse and the shader compiles never land on the page's own opening (the name rise, the first 2 s).
(() => {
// A classic script (module scripts don't load from file:// pages); three.js comes in through the page's import map.
const startMs = +(document.currentScript?.dataset.start ?? 2000);
const firstPaint = () => new Promise((r) => {
  const hit = () => performance.getEntriesByType('paint').find((e) => e.name === 'first-contentful-paint');
  const e = hit(); if (e) return r(e.startTime);
  try { const po = new PerformanceObserver(() => { const f = hit(); if (f) { po.disconnect(); r(f.startTime); } }); po.observe({ type: 'paint', buffered: true }); } catch (err) { r(performance.now()); }
  setTimeout(() => r(performance.now()), 4000);
});
let THREE, RoomEnvironment, HorizontalBlurShader, VerticalBlurShader;
// loaded on first need only (a stage that stays on its posters never loads three.js)
let threeP = null;
const loadThree = () => threeP || (threeP = (async () => {
  const fp = await firstPaint();
  await new Promise((r) => setTimeout(r, Math.max(0, fp + startMs - performance.now())));
  THREE = await import('three');
  [{ RoomEnvironment }, { HorizontalBlurShader }, { VerticalBlurShader }] = await Promise.all([
    import('three/addons/environments/RoomEnvironment.js'),
    import('three/addons/shaders/HorizontalBlurShader.js'),
    import('three/addons/shaders/VerticalBlurShader.js'),
  ]);
  return THREE;
})().catch((e) => { console.warn('hero-3d-objects: 3D unavailable, posters stay', e); document.documentElement.classList.add('h3d-no-3d'); throw e; }));

const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');

// ---------- geometry --------------------------------------------------------------------------
// A thrown vessel from a measured outer profile [[r, y], ...] (y 0 → 1 bottom → top, r in units of
// the height). Adds a recessed foot ring, a rounded lip and an inner wall down to `depth`, so the
// mouth reads as a real opening when the object tilts. Returns a geometry centred on its middle.
function vessel(outer, { thickness = 0.022, depth = 0.55, foot = 0.82, lipRound = 0.5, segments = 112, ribs = null } = {}) {
  const P = [];
  const o = outer.map(([r, y]) => [r, y]);
  if (ribs) for (const p of o) if (p[1] > ribs.from && p[1] < ribs.to) { const u = (p[1] - ribs.from) / (ribs.to - ribs.from); p[0] += ribs.amp * Math.sqrt(Math.sin(Math.PI * u)) * (0.5 + 0.5 * Math.cos(u * Math.PI * 2 * ribs.count + Math.PI)) * (1 + 0.25 * Math.sin(u * 23.1)); }
  const r0 = o[0][0];
  const t = thickness;
  // underside: centre → foot ring (a shallow recess, then the ring's rounded edge)
  P.push([0.0001, 0.012]);
  P.push([r0 * foot * 0.92, 0.012]);
  P.push([r0 * foot, 0.004]);
  P.push([r0 * foot + t * 0.6, 0]);
  P.push([r0 - t * 0.5, 0]);
  P.push([r0 - t * 0.12, t * 0.12]);
  for (let i = 1; i < o.length; i++) P.push(o[i]);
  // lip: round over the top
  const [rt, yt] = o[o.length - 1];
  const steps = 7;
  for (let i = 1; i <= steps; i++) {
    const a = (i / steps) * Math.PI;
    P.push([rt - t / 2 + Math.cos(a) * (t / 2), yt + Math.sin(a) * t * lipRound]);
  }
  // inner wall: the outer profile offset inward, down to depth
  for (let i = o.length - 1; i >= 0; i--) {
    const [r, y] = o[i];
    if (y < 1 - depth) break;
    P.push([Math.max(0.002, r - t), y - 0.002]);
  }
  const yb = P[P.length - 1][1];
  P.push([0.0001, yb - 0.01]);
  const pts = P.map(([r, y]) => new THREE.Vector2(r, y - 0.5));
  const g = new THREE.LatheGeometry(pts, segments);
  // texture v follows the object, not the point index: 0-0.05 underside, 0.05-0.8 outer wall by height,
  // 0.8-0.83 lip, 0.83-1 inside. Glaze bands and runs can then be painted at real heights.
  const nFoot = 6, nOuter = o.length - 1, nLip = steps, N = P.length;
  const pv = P.map((p, j) => j < nFoot ? 0.05 * j / nFoot : j < nFoot + nOuter ? 0.05 + 0.75 * p[1] : j < nFoot + nOuter + nLip ? 0.8 + 0.03 * (j - nFoot - nOuter) / nLip : 0.83 + 0.17 * (j - nFoot - nOuter - nLip) / Math.max(1, N - 1 - nFoot - nOuter - nLip));
  const uv = g.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setY(k, pv[Math.round(uv.getY(k) * (N - 1))]);
  return g;
}

// Catmull-Rom through hand-measured control points [[r, y], ...], sampled to n points (for profiles not traced from a photo).
function profileFrom(points, n = 56) {
  const c = new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y)));
  return c.getSpacedPoints(n - 1).map((p) => [p.x, p.y]);
}

// ---------- surface textures (small canvases drawn with 2D ops, built one per idle slot) ----------
// While a stage builds, paint jobs are queued and run one per idle slot (so no long task); otherwise at once.
let paintQueue = null;
function canvasTex(w, h, draw, srgb) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const tx = new THREE.CanvasTexture(c);
  const paint = () => { draw(c.getContext('2d'), w, h); tx.needsUpdate = true; };
  if (paintQueue) paintQueue.push(paint); else paint();
  tx.wrapS = THREE.RepeatWrapping; tx.wrapT = THREE.ClampToEdgeWrapping;
  tx.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tx.anisotropy = 4;
  return tx;
}
function flatTex(v) { const c = Math.round(v * 255); return canvasTex(4, 4, (g, w, h) => { g.fillStyle = `rgb(${c},${c},${c})`; g.fillRect(0, 0, w, h); }, false); }
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function bands(g, w, h, stops) { const gr = g.createLinearGradient(0, h, 0, 0); for (const [v, c] of stops) gr.addColorStop(v, c); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
const Y_ = (h, v) => h * (1 - v); // texture v (0 foot → 0.8 lip → 1 inside) to canvas y

// Glaze over clay. bands: [[v, colour], ...] painted up the object (v: 0-0.05 underside, 0.05-0.8 outer
// wall by height, 0.8-0.83 lip, 0.83-1 inside). Runs: glaze flowing down from the shoulder, darker where it
// pools, lighter where it thins. footBand: the unglazed, matte foot ring (v below it).
function glazeMaps({ bands: st, runs = 70, seed = 7, mottle = 0.6, speckle = 900, footBand = 0.06, pool = 'rgba(30,0,6,0.22)', thin = 'rgba(255,200,205,0.14)', rings = 10, crackle = 0, crackleColor = 'rgba(255,215,215,0.10)', crackleWidth = 0.8, gloss = 0.14, bloom = 0, bloomColor = 'rgba(240,150,165,0.5)' }) {
  const R = rng(seed);
  const map = canvasTex(512, 512, (g, w, h) => {
    bands(g, w, h, st);
    for (let i = 0; i < runs; i++) {
      const x = R() * w, v0 = 0.5 + R() * 0.28, len = 0.12 + R() * 0.38, wd = 2 + R() * 9;
      const y0 = Y_(h, v0), y1 = Y_(h, Math.max(0.07, v0 - len));
      const lg = g.createLinearGradient(0, y0, 0, y1);
      const c = R() < 0.55 ? pool : thin;
      lg.addColorStop(0, 'rgba(0,0,0,0)'); lg.addColorStop(0.35, c); lg.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = mottle; g.fillStyle = lg;
      g.fillRect(x, y0, wd, y1 - y0); g.fillRect(x - w, y0, wd, y1 - y0);
    }
    g.globalAlpha = 1;
    for (let i = 0; i < rings; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.025)' : 'rgba(255,255,255,0.02)'; g.fillRect(0, Y_(h, 0.1 + R() * 0.68), w, 1 + R() * 2); }
    for (const col of ['rgba(25,0,4,0.16)', 'rgba(255,225,225,0.10)']) { g.fillStyle = col; for (let i = 0; i < speckle / 2; i++) { const s = 0.8 + R() * 1.6; g.fillRect(R() * w, Y_(h, 0.06 + R() * 0.74), s, s); } }
    // bloom: a pale mottled veil (copper red that has bloomed lighter in patches, as peach-bloom glazes do)
    if (bloom) { const sp = []; for (let i = 0; i < bloom; i++) sp.push([R(), 0.08 + R() * 0.72, 3 + R() * 10, true, 0.35 + R() * 0.65, 0.5 + R() * 1.6]); paintClouds(g, w, h, sp, bloomColor, bloomColor); }
    if (crackle) { g.strokeStyle = crackleColor; g.lineWidth = crackleWidth; g.beginPath(); for (let i = 0; i < crackle; i++) { let x = R() * w, y = Y_(h, 0.08 + R() * 0.7); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (R() - 0.5) * 18; y += (R() - 0.5) * 18; g.lineTo(x, y); } } g.stroke(); }
  }, true);
  const rough = canvasTex(64, 256, (g, w, h) => {
    const gv = (k) => { const c = Math.round(Math.min(1, gloss * k) * 255); return `rgb(${c},${c},${c})`; }; // gloss: the glaze's own roughness under the clear coat
    bands(g, w, h, [[0, '#cfcfcf'], [footBand, '#c4c4c4'], [footBand + 0.012, gv(1.17)], [0.8, gv(1)], [0.86, gv(1.6)], [1, gv(2.05)]]);
    for (let i = 0; i < 200; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},0.07)`; g.fillRect(R() * w, Y_(h, 0.08 + R() * 0.7), 1, 4 + R() * 12); }
  }, false);
  return { map, rough };
}

// Soft random bumps as a tangent-space normal map (orange peel on glaze, hammer marks on metal).
function bumpNormal({ cells = 260, strength = 0.5, seed = 3, stretch = 1, size = 256 }) {
  const R = rng(seed);
  return canvasTex(size, size, (g, w, h) => {
    g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, w, h);
    // one soft bump drawn once, then stamped (a gradient per bump is ten times slower)
    const sp = document.createElement('canvas'); sp.width = sp.height = 64; const sg = sp.getContext('2d');
    const gr = sg.createRadialGradient(32 - 11, 32 - 11, 0, 32, 32, 32), s = strength * 60;
    gr.addColorStop(0, `rgba(${128 - s},${128 + s},255,0.5)`); gr.addColorStop(1, 'rgba(128,128,255,0)');
    sg.fillStyle = gr; sg.fillRect(0, 0, 64, 64);
    for (let i = 0; i < cells; i++) { const x = R() * w, y = R() * h, r = 3 + R() * 9 * (size / 256); g.drawImage(sp, x - r, y - r * stretch, r * 2, r * 2 * stretch); }
  }, false);
}

// Silver with tarnish: satin metal, a soft tarnish band rising from the foot and a few faint clouds.
// (Hard dark blots on a mirror read as dents, so the tarnish stays soft and low in contrast.)
function metalMaps({ base = '#d6d3cc', tarnish = '#6a5c4f', patches = 40, seed = 9, rough = '#4a4a4a', patchK = [0.12, 0.3], patchEdge = 0, patchSize = [18, 40], foot = 1, clusters = 0, flecks = 0, size = 256 }) {
  const R = rng(seed); const spots = [];
  for (let i = 0; i < patches; i++) { const v = 0.08 + Math.pow(R(), 1.4) * 0.66; spots.push([R(), v, patchSize[0] + R() * patchSize[1], patchK[0] + R() * patchK[1]]); }
  // clusters: irregular corrosion islands (overlapping spots around a centre), heavier low on the body and at the lip
  for (let c = 0; c < clusters; c++) {
    const u0 = R(), v0 = R() < 0.25 ? 0.7 + R() * 0.08 : 0.08 + Math.pow(R(), 1.6) * 0.6, r0 = 0.03 + R() * 0.07;
    for (let i = 0; i < 16; i++) { const a = R() * 6.283, d = Math.sqrt(R()) * r0; spots.push([u0 + Math.cos(a) * d, v0 + Math.sin(a) * d * 0.9, (r0 * 256) * (0.25 + R() * 0.35), patchK[0] + R() * patchK[1]]); }
  }
  const rgba = (hex, k) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${k})`; };
  const paint = (g, w, h, a, col) => {
    g.fillStyle = a; g.fillRect(0, 0, w, h);
    bands(g, w, h, [[0, col(0.75 * foot)], [0.08, col(0.6 * foot)], [0.2, col(0.3 * foot)], [0.34, col(0)], [1, col(0)]]);
    for (const [u, v, r, k] of spots) for (const dx of [0, -w, w]) {
      const x = u * w + dx, y = Y_(h, v), rr = r * w / 256; const gr = g.createRadialGradient(x, y, 0, x, y, rr);
      gr.addColorStop(0, col(k)); if (patchEdge) gr.addColorStop(patchEdge, col(k * 0.85)); gr.addColorStop(1, col(0)); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    // flecks: small crisp corrosion pits, denser low on the body
    const F = rng(seed + 5);
    for (let i = 0; i < flecks; i++) { const v = 0.07 + Math.pow(F(), 2.2) * 0.72, r = (0.3 + F() * F() * 1.4) * w / 256, x = F() * w, y = Y_(h, v); g.fillStyle = col(0.2 + F() * 0.4); g.beginPath(); for (let j = 0; j < 3; j++) g.ellipse(x + (F() - 0.5) * r * 3, y + (F() - 0.5) * r * 2, r * (0.6 + F()), r * (0.4 + F() * 0.6), F() * 3, 0, 6.283); g.fill(); }
  };
  const map = canvasTex(size, size, (g, w, h) => paint(g, w, h, base, (k) => rgba(tarnish, k)), true);
  const roughT = canvasTex(128, 128, (g, w, h) => paint(g, w, h, rough, (k) => `rgba(205,205,205,${k})`), false);
  return { map, rough: roughT };
}

// clouds: soft firing clouds (light and dark patches, as on smoked or burnished clay), the same in the roughness map
function cloudSpots(seed, n) { const R = rng(seed * 7 + 1), a = []; for (let i = 0; i < n; i++) a.push([R(), 0.06 + R() * 0.74, 14 + R() * 46, R() < 0.5, 0.25 + R() * 0.55, 0.6 + R() * 1.4]); return a; }
function paintClouds(g, w, h, spots, light, dark, k = 1) {
  for (const [u, v, r, lt, a, st] of spots) for (const dx of [0, -w, w]) {
    const x = u * w + dx, y = Y_(h, v), rr = r * w / 256;
    g.save(); g.translate(x, y); g.scale(1, st); const gr = g.createRadialGradient(0, 0, 0, 0, 0, rr);
    gr.addColorStop(0, lt ? light : dark); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a * k; g.fillStyle = gr; g.fillRect(-rr, -rr, rr * 2, rr * 2); g.restore();
  }
  g.globalAlpha = 1;
}
function grainMap({ base, dark, light, seed = 11, rings = 0, lip = null, clouds = 0, burnish = 0 }) {
  const R = rng(seed);
  return canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    if (clouds) paintClouds(g, w, h, cloudSpots(seed, clouds), light, dark);
    for (let i = 0; i < burnish; i++) { g.fillStyle = R() < 0.6 ? light : dark; g.globalAlpha = 0.05 + R() * 0.08; g.fillRect(R() * w, Y_(h, 0.08 + R() * 0.7), 1 + R() * 3, 8 + R() * 40); }
    g.globalAlpha = 1;
    if (lip) bands(g, w, h, [[0, 'rgba(0,0,0,0)'], [0.77, 'rgba(0,0,0,0)'], [0.81, lip], [0.86, lip], [0.95, 'rgba(0,0,0,0)']]);
    for (let i = 0; i < rings; i++) { g.fillStyle = R() < 0.5 ? dark : light; g.globalAlpha = 0.22; g.fillRect(0, R() * h, w, 1 + R() * 3); }
    g.globalAlpha = 1;
    for (const col of [dark, light]) for (const a of [0.03, 0.08, 0.13, 0.18]) { g.fillStyle = col; g.globalAlpha = a; for (let i = 0; i < 300; i++) g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); }
    g.globalAlpha = 1;
  }, true);
}

// ---------- materials ---------------------------------------------------------------------------
// kind 'glaze': glossy glaze over clay (bands, runs, speckle; clearcoat with orange peel).
// kind 'metal': hand-raised silver or bronze with tarnish. kind 'matte': burnished or bisque clay.
function makeMaterial(spec = {}, { lite = false } = {}) {
  const k = spec.kind || 'glaze';
  // lite: MeshStandardMaterial with the same maps (software renderers, slow GPUs); full: physical layers.
  const M = lite ? THREE.MeshStandardMaterial : THREE.MeshPhysicalMaterial;
  if (k === 'glaze') {
    const { map, rough } = glazeMaps(spec);
    const m = new M({ color: 0xffffff, map, roughnessMap: rough, roughness: 1, metalness: 0, envMapIntensity: spec.env ?? 1 });
    if (!lite) Object.assign(m, {
      clearcoat: spec.coat ?? 1, clearcoatRoughness: spec.coatRoughness ?? 0.05,
      clearcoatNormalMap: bumpNormal({ cells: 420, strength: 0.2, seed: (spec.seed || 5) + 1 }), clearcoatNormalScale: new THREE.Vector2(0.22, 0.22),
      iridescence: spec.iridescence ?? 0, iridescenceIOR: 1.6, iridescenceThicknessMinimum: spec.iriMin ?? 180, iridescenceThicknessMaximum: spec.iriMax ?? 420,
    });
    else Object.assign(m, { normalMap: bumpNormal({ cells: 420, strength: 0.2, seed: (spec.seed || 5) + 1 }), normalScale: new THREE.Vector2(0.15, 0.15) });
    return m;
  }
  if (k === 'metal') {
    const { map, rough } = metalMaps(spec);
    return new M({
      color: new THREE.Color(spec.color || '#ffffff'), map, roughnessMap: rough, roughness: 1, metalness: spec.metalness ?? 0.92,
      normalMap: bumpNormal({ cells: 320, strength: 0.5, seed: spec.seed || 9, stretch: 0.6 }), normalScale: new THREE.Vector2(spec.hammer ?? 0.12, spec.hammer ?? 0.12),
      envMapIntensity: spec.env ?? 1.1,
    });
  }
  const m = new M({
    color: 0xffffff, map: grainMap({ base: spec.color || '#2c2e2d', dark: spec.dark || '#151615', light: spec.light || '#565958', seed: spec.seed || 13, rings: spec.rings ?? 40, lip: spec.lip, clouds: spec.clouds || 0, burnish: spec.burnish || 0 }),
    roughnessMap: spec.clouds ? canvasTex(64, 128, (g, w, h) => { const c = Math.round((spec.roughness ?? 0.55) * 255); g.fillStyle = `rgb(${c},${c},${c})`; g.fillRect(0, 0, w, h); paintClouds(g, w, h, cloudSpots(spec.seed || 13, spec.clouds), 'rgb(255,255,255)', 'rgb(40,40,40)', spec.roughVar ?? 0.6); }, false) : flatTex(spec.roughness ?? 0.55), roughness: 1, metalness: 0, // always a map, so every material shares one shader program
    normalMap: bumpNormal({ cells: 520, strength: 0.45, seed: spec.seed || 13 }), normalScale: new THREE.Vector2(spec.grain ?? 0.5, spec.grain ?? 0.5),
    envMapIntensity: spec.env ?? 0.9,
  });
  if (!lite) Object.assign(m, { sheen: spec.sheen ?? 0.5, sheenRoughness: spec.sheenRoughness ?? 0.5, sheenColor: new THREE.Color(spec.sheenColor || '#9a9a96') });
  return m;
}

// A product-shot studio for reflections: a light-grey page behind the objects, a large soft key top
// left, a thin strip light on the right, a dim ceiling. Glossy glaze then shows one big soft highlight and
// a rim line (as in museum photography), instead of a scatter of small panel reflections.
function studioScene({ ground = 0.82, walls = 0.32, key = 9, strip = 4.5, top = 1.6 } = {}) {
  const sc = new THREE.Scene();
  const basic = (v, side = THREE.FrontSide) => new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v), side, toneMapped: false });
  sc.add(new THREE.Mesh(new THREE.BoxGeometry(12, 12, 12), basic(walls, THREE.BackSide)));
  const panel = (w, h, v, pos) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic(v, THREE.DoubleSide)); m.position.set(...pos); m.lookAt(0, 0, 0); sc.add(m); return m; };
  panel(12, 12, ground, [0, 0, -5.9]);       // the page behind the objects
  panel(4.2, 3.2, key, [-3.4, 3.2, 3.6]);    // key softbox, upper left, in front
  panel(0.55, 6, strip, [4.6, 0.4, 1.6]);    // strip light, right
  panel(8, 8, top, [0, 5.9, 0]);             // ceiling bounce
  panel(3, 2, 1.2, [2.5, -2.5, 4.5]);        // a low fill card, front right
  return sc;
}

let soft = null;
function softwareGL() {
  if (soft !== null) return soft;
  try { const gl = document.createElement('canvas').getContext('webgl2'); const ext = gl && gl.getExtension('WEBGL_debug_renderer_info'); const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ''; soft = /swiftshader|llvmpipe|software|basic render/i.test(name); gl?.getExtension('WEBGL_lose_context')?.loseContext(); } catch (e) { soft = false; }
  return soft;
}
const idle = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(() => r(), { timeout: 90 }) : setTimeout(r, 16)));

// ---------- the stage ---------------------------------------------------------------------------
function liveStage(canvas, opts = {}, posters = null) {
  const o = {
    objects: [], layout: null, fov: 18, arriveFrom: [1.2, -0.3], arriveDelay: 120, arriveStagger: 120, startAt: 0,
    pointer: true, maxDpr: 2, drift: 14, scroll: false, scrollRise: 0.3, onHover: null, onStart: null,
    light: [-0.55, 0.8, 0.85], keyIntensity: 1.5, fillIntensity: 0.35, toneMapping: 'aces', exposure: 1, envIntensity: 1,
    ...opts,
  };
  // one key light for the whole stage: every object casts its shadow on the page away from it, further the higher it floats
  // (shadowOffset: px of shadow travel per px of height, the same knob the poster tier uses), so all shadows agree
  o.shadow = { darkness: null, blur: 1.1, offset: [6, -10], opacity: 1, far: 420, ...(opts.shadow || {}) };
  const shear = o.shadowOffset ?? [0.13, 0.21];
  const state = { w: 0, h: 0, ready: false, built: false, visible: false, armed: false, running: false, started: false, t0: 0, last: 0, dpr: 1, slow: 0, frames: 0, scrollY: 0, scrollV: 0, top: 0, raf: 0 };
  // quality: 'auto' picks 'lite' on software renderers (no GPU), where physical layers and MSAA cost several times per pixel.
  let lite = o.quality === 'lite';
  if (o.quality === 'auto' || o.quality == null) lite = softwareGL();
  const renderEvery = o.renderEvery ?? 1;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: o.antialias ?? !lite, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { canvas.style.display = 'none'; return { destroy() {}, failed: true }; }
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = o.toneMapping === 'agx' ? THREE.AgXToneMapping : o.toneMapping === 'neutral' ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = o.exposure;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(o.fov, 1, 10, 20000);
  const key = new THREE.DirectionalLight(0xffffff, o.keyIntensity); scene.add(key);
  const fill = new THREE.HemisphereLight(0xffffff, 0x8a8580, o.fillIntensity); scene.add(fill);

  const bodies = o.objects.map((spec, i) => ({
    spec, mesh: null, i, label: spec.label || '', radius: 0.5, hidden: false,
    p: new THREE.Vector3(), v: new THREE.Vector3(), a: { x: 0, y: 0, z: 0, size: 100, tilt: [0, 0], spin: 0.2 },
    tilt: [0, 0], tiltV: [0, 0], spin: (i * 2.399) % (Math.PI * 2), spinV: 0, phase: i * 17.3, arriveAt: 0, placed: false, screen: [0, 0, 0],
  }));

  // ---- contact shadow (the three.js contact-shadow method: depth seen from the page plane, blurred twice)
  const SH = { w: 512, h: 320 };
  const shadowGroup = new THREE.Group();
  shadowGroup.rotation.x = Math.PI / 2; // local +y → world +z, toward the viewer
  scene.add(shadowGroup);
  const rtA = new THREE.WebGLRenderTarget(SH.w, SH.h); rtA.texture.generateMipmaps = false;
  const rtB = new THREE.WebGLRenderTarget(SH.w, SH.h); rtB.texture.generateMipmaps = false;
  const planeGeo = new THREE.PlaneGeometry(1, 1).rotateX(Math.PI / 2);
  const planeMat = new THREE.MeshBasicMaterial({ map: rtA.texture, opacity: o.shadow.opacity, transparent: true, depthWrite: false, toneMapped: false });
  const plane = new THREE.Mesh(planeGeo, planeMat);
  plane.renderOrder = -1; plane.scale.y = -1; plane.frustumCulled = false;
  shadowGroup.add(plane);
  const blurPlane = new THREE.Mesh(planeGeo); blurPlane.visible = false; shadowGroup.add(blurPlane);
  const shadowCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, o.shadow.far);
  shadowCam.rotation.x = Math.PI / 2; shadowGroup.add(shadowCam);
  const depthMat = new THREE.MeshDepthMaterial();
  // darkness: the theme's shadow strength (--p-shadow on the canvas) unless set; read on resize and theme change, never in frames
  const cssDark = () => { const v = parseFloat(getComputedStyle(canvas).getPropertyValue('--p-shadow')); return Number.isFinite(v) ? v / 0.33 : 0.6; };
  depthMat.userData.darkness = { value: o.shadow.darkness ?? cssDark() };
  depthMat.onBeforeCompile = (sh) => {
    sh.uniforms.darkness = depthMat.userData.darkness;
    sh.uniforms.shear = { value: new THREE.Vector2(shear[0], -shear[1]) };
    // cast along the key light: each vertex slides over the page by its height (world z), so the shadow is the object's own silhouette
    sh.vertexShader = `uniform vec2 shear;\n${sh.vertexShader.replace('#include <project_vertex>', 'vec4 wp = modelMatrix * vec4( transformed, 1.0 ); wp.xy += shear * wp.z; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;')}`;
    sh.fragmentShader = `uniform float darkness;\n${sh.fragmentShader.replace('gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );', 'gl_FragColor = vec4( vec3( 0.0 ), pow( 1.0 - fragCoordZ, 1.8 ) * darkness );')}`;
  };
  depthMat.depthTest = false; depthMat.depthWrite = false;
  const hBlur = new THREE.ShaderMaterial(HorizontalBlurShader); hBlur.depthTest = false;
  const vBlur = new THREE.ShaderMaterial(VerticalBlurShader); vBlur.depthTest = false;
  function renderShadow() {
    plane.visible = false;
    scene.overrideMaterial = depthMat;
    renderer.setRenderTarget(rtA); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, shadowCam);
    scene.overrideMaterial = null;
    const blur = (amount) => {
      blurPlane.visible = true;
      blurPlane.material = hBlur; hBlur.uniforms.tDiffuse.value = rtA.texture; hBlur.uniforms.h.value = amount / 256;
      renderer.setRenderTarget(rtB); renderer.render(blurPlane, shadowCam);
      blurPlane.material = vBlur; vBlur.uniforms.tDiffuse.value = rtB.texture; vBlur.uniforms.v.value = amount / 256;
      renderer.setRenderTarget(rtA); renderer.render(blurPlane, shadowCam);
      blurPlane.visible = false;
    };
    blur(o.shadow.blur); blur(o.shadow.blur * 0.4);
    renderer.setRenderTarget(null);
    plane.visible = true;
  }

  // ---- heavy set-up, one piece per idle slot so the opening never freezes:
  // environment map → each object's geometry and textures → shader compiles → first shadow.
  async function setup() {
    await idle();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = o.environment === 'room' ? new RoomEnvironment() : studioScene(o.studio);
    scene.environment = pmrem.fromScene(room, 0.02, 0.1, 100, { size: lite ? 128 : 256 }).texture; scene.environmentIntensity = o.envIntensity;
    // silver needs its own room to read as old silver: a mid-grey floor, a bright key and strip (too dark a room makes grey steel, too pale white plastic)
    let metalEnv = null;
    if (o.metalStudio !== false && bodies.some((b) => (b.spec.material || {}).kind === 'metal')) {
      const mroom = studioScene({ ground: 0.72, walls: 0.24, key: 12, strip: 7, top: 2.6, ...(o.metalStudio || {}) });
      metalEnv = pmrem.fromScene(mroom, 0.015, 0.1, 100, { size: lite ? 128 : 256 }).texture;
      mroom.traverse((m) => { m.geometry?.dispose(); m.material?.dispose?.(); });
    }
    pmrem.dispose(); room.traverse?.((m) => { m.geometry?.dispose(); m.material?.dispose?.(); });
    for (const b of bodies) {
      await idle();
      const geo = b.spec.build(THREE); geo.computeBoundingSphere();
      paintQueue = [];
      const mat = b.spec.materialObject || makeMaterial(b.spec.material || {}, { lite });
      if (metalEnv && !b.spec.materialObject && (b.spec.material || {}).kind === 'metal') mat.envMap = metalEnv;
      const jobs = paintQueue; paintQueue = null;
      for (const job of jobs) { await idle(); job(); }
      b.mesh = new THREE.Mesh(geo, mat); b.radius = geo.boundingSphere.radius; b.mesh.visible = false;
      scene.add(b.mesh);
    }
    while (state.w < 2) await new Promise((r) => setTimeout(r, 100));
    layoutBodies(true);
    for (const b of bodies) {
      await idle();
      b.mesh.visible = true;
      try { if (renderer.compileAsync) await renderer.compileAsync(b.mesh, camera, scene); } catch (e) { /* compiled on first draw */ }
      b.mesh.visible = false;
    }
    await idle();
    const tmp = new THREE.Scene(); tmp.add(new THREE.Mesh(bodies[0].mesh.geometry, depthMat));
    const bp1 = new THREE.Mesh(planeGeo, hBlur), bp2 = new THREE.Mesh(planeGeo, vBlur); tmp.add(bp1, bp2);
    renderer.setRenderTarget(rtA);
    try { if (renderer.compileAsync) await renderer.compileAsync(tmp, shadowCam); } catch (e) { /* first draw */ }
    renderer.setRenderTarget(null);
    tmp.clear();
    try { if (renderer.compileAsync) await renderer.compileAsync(plane, camera, scene); } catch (e) { /* first draw */ }
    state.built = true;
    if (reduceMQ.matches) { place(); renderOnce(); posters?.hide(); } else wake();
  }

  // ---- sizing
  function layoutBodies(first) {
    if (!o.layout || !state.w) return;
    const L = o.layout(state.w, state.h);
    bodies.forEach((b, i) => {
      const a = L[i] || L[L.length - 1];
      b.a = { tilt: [0, 0], spin: 0.25, z: a.size * 0.6, ...a };
      b.hidden = !!a.hidden;
      if (b.mesh) { b.mesh.scale.setScalar(a.size); if (b.hidden) b.mesh.visible = false; }
      if (first || reduceMQ.matches || !state.started) b.tilt = [...b.a.tilt];
    });
  }
  function resize(w, h) {
    if (w < 2 || h < 2) return;
    state.w = w; state.h = h;
    renderer.setPixelRatio(state.dpr);
    renderer.setSize(w, h, false);
    const dist = (h / 2) / Math.tan(THREE.MathUtils.degToRad(o.fov / 2));
    camera.aspect = w / h; camera.position.set(0, 0, dist); camera.near = dist * 0.3; camera.far = dist * 2; camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
    key.position.copy(new THREE.Vector3(...o.light).normalize().multiplyScalar(dist));
    plane.scale.set(w * 1.2, -1, h * 1.2); blurPlane.scale.set(w * 1.2, 1, h * 1.2);
    shadowCam.left = -w * 0.6; shadowCam.right = w * 0.6; shadowCam.top = h * 0.6; shadowCam.bottom = -h * 0.6; shadowCam.updateProjectionMatrix();
    shadowGroup.position.set(o.shadow.offset[0], o.shadow.offset[1], 0);
    if (o.shadow.darkness == null) depthMat.userData.darkness.value = cssDark();
    layoutBodies(!state.ready);
    state.ready = true;
    measureTop();
    if (state.built && (reduceMQ.matches || !state.running)) renderOnce();
  }
  function measureTop() { const r = canvas.getBoundingClientRect(); state.top = r.top + scrollY; state.scrollY = scrollY; }
  function targetOf(b, t) {
    const a = b.a; t += b.phase;
    const d = reduceMQ.matches ? 0 : o.drift;
    let x = a.x - state.w / 2 + Math.sin(t * 0.41) * d + Math.sin(t * 0.17) * d * 0.7;
    let y = state.h / 2 - a.y + Math.cos(t * 0.33) * d * 0.9;
    const z = a.z + Math.sin(t * 0.23) * d * 1.2;
    if (o.scroll && !reduceMQ.matches) {
      const p = Math.max(0, Math.min(1.2, (state.scrollY - state.top) / Math.max(1, state.h)));
      y += p * state.h * o.scrollRise * (0.7 + (b.i % 3) * 0.25);
    }
    return [x, y, z];
  }
  // hand-over from the posters: each mesh starts exactly where its poster is now, at the poster's angle
  state.gate = !posters;
  posters?.landed.then(() => { state.gate = true; wake(); });
  function takeOver(now) {
    const H = posters.handover(), t = now / 1000, dist = camera.position.z;
    for (const b of bodies) {
      if (!b.mesh) continue;
      const [tx, ty, tz] = targetOf(b, t), hv = H[b.i], k = dist / (dist - tz);
      if (hv) b.p.set((hv.x - state.w / 2) / k, (state.h / 2 - hv.y) / k, tz); else b.p.set(tx, ty, tz);
      b.v.set(0, 0, 0); b.tiltV = [0, 0]; b.tilt = [b.a.tilt[0], b.a.tilt[1] - (hv ? hv.rot : 0)];
      b.spin = 0; b.spinV = b.a.spin; b.placed = true; b.arriveAt = now - 5000; b.mesh.visible = !b.hidden;
    }
    state.handing = true;
  }
  function place() {
    const now = performance.now(), t = now / 1000;
    for (const b of bodies) {
      if (!b.mesh) continue;
      const [x, y, z] = targetOf(b, t);
      b.v.set(0, 0, 0); b.tiltV = [0, 0];
      if (reduceMQ.matches || o.arrive === false) { b.p.set(x, y, z); b.placed = true; b.tilt = [...b.a.tilt]; b.spinV = b.a.spin; b.mesh.visible = !b.hidden; continue; }
      const f = b.a.from || (typeof o.arriveFrom === 'function' ? o.arriveFrom(state.w, state.h) : o.arriveFrom); const k = b.a.from ? 0.3 : (b.i % 3) / 3;
      b.p.set((f[0] - 0.5) * state.w + (k - 0.3) * state.w * 0.25, (0.5 - f[1]) * state.h + (k - 0.3) * state.h * 0.2, z + 160);
      b.tilt = [b.a.tilt[0] + 0.8 * (b.i % 2 ? 1 : -1), b.a.tilt[1] + 0.9 * (b.i % 2 ? -1 : 1)]; b.spinV = 3.2 * (b.i % 2 ? -1 : 1);
      b.arriveAt = now + o.arriveDelay + b.i * o.arriveStagger; b.placed = false; b.mesh.visible = false;
    }
  }

  // ---- pointer (events only; no layout reads inside frames)
  const ptr = { x: -9999, y: -9999, vx: 0, vy: 0, t: 0, inside: false };
  let box = null;
  function onMove(e) {
    if (!box || e.type === 'pointerdown') box = canvas.getBoundingClientRect();
    const x = e.clientX - box.left, y = e.clientY - box.top, t = performance.now();
    if (ptr.t && t - ptr.t < 200) { const dt = Math.max(8, t - ptr.t) / 1000; ptr.vx = ptr.vx * 0.4 + 0.6 * (x - ptr.x) / dt; ptr.vy = ptr.vy * 0.4 + 0.6 * (y - ptr.y) / dt; } else { ptr.vx = ptr.vy = 0; }
    ptr.x = x; ptr.y = y; ptr.t = t; ptr.inside = x >= 0 && y >= 0 && x <= box.width && y <= box.height;
    if (ptr.inside) wake();
  }
  function onLeave() { ptr.inside = false; ptr.x = ptr.y = -9999; }
  function onScroll() { const y = scrollY; state.scrollV += y - state.scrollY; state.scrollY = y; box = null; wake(); }
  if (o.pointer) {
    addEventListener('pointermove', onMove, { passive: true });
    addEventListener('pointerdown', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
  }
  addEventListener('scroll', onScroll, { passive: true });

  // ---- physics: spring to the resting place, pointer push and flick, scroll kick, soft collisions
  const tmp = new THREE.Vector3(), rel = new THREE.Vector3();
  function step(dt, now) {
    const t = now / 1000;
    const pointerOn = o.pointer && ptr.inside && !reduceMQ.matches;
    const kick = Math.max(-80, Math.min(80, state.scrollV)); state.scrollV = 0;
    ptr.vx *= Math.pow(0.02, dt); ptr.vy *= Math.pow(0.02, dt);
    for (const b of bodies) {
      if (b.hidden || !b.mesh) continue;
      if (!b.placed) { if (now < b.arriveAt) continue; b.placed = true; b.mesh.visible = true; }
      const [tx, ty, tz] = targetOf(b, t);
      const age = (now - b.arriveAt) / 1000;
      const k = age < 1.1 ? 30 : 10, c = age < 1.1 ? 8.5 : 4.4; // firm arrival (one small overshoot), then a loose float
      b.v.x += ((tx - b.p.x) * k - b.v.x * c) * dt;
      b.v.y += ((ty - b.p.y) * k - b.v.y * c) * dt;
      b.v.z += ((tz - b.p.z) * k - b.v.z * c) * dt;
      if (pointerOn && b.placed) {
        const dx = b.screen[0] - ptr.x, dy = b.screen[1] - ptr.y, d = Math.hypot(dx, dy), rr = b.screen[2], reach = rr * 1.3 + 50;
        if (d < reach) {
          const f = (1 - d / reach) ** 2, nx = dx / (d || 1), ny = dy / (d || 1);
          b.v.x += nx * f * 1100 * dt; b.v.y -= ny * f * 1100 * dt;
          b.tiltV[1] -= nx * f * 2.2 * dt; b.tiltV[0] -= ny * f * 2.2 * dt;
          const sp = Math.hypot(ptr.vx, ptr.vy);
          if (sp > 60 && d < rr * 1.1) {
            const j = Math.min(1, sp / 2000) * f;
            b.v.x += ptr.vx * j * 4 * dt; b.v.y -= ptr.vy * j * 4 * dt;
            b.tiltV[1] -= ptr.vx * j * 0.02 * dt; b.tiltV[0] += ptr.vy * j * 0.02 * dt;
            b.spinV += (ptr.vx * (dy / (rr || 1))) * j * 0.03 * dt;
          }
        }
      }
      if (kick) { b.spinV += kick * 0.012 * (b.i % 2 ? 1 : -1); b.tiltV[0] += kick * 0.004; }
      const wob = [Math.sin(t * 0.7 + b.phase) * 0.05, Math.cos(t * 0.53 + b.phase) * 0.06];
      for (let j = 0; j < 2; j++) { b.tiltV[j] += ((b.a.tilt[j] + wob[j] - b.tilt[j]) * 8 - b.tiltV[j] * 3) * dt; b.tilt[j] += b.tiltV[j] * dt; }
      b.spinV += (b.a.spin - b.spinV) * 0.8 * dt; b.spin += b.spinV * dt;
      b.p.addScaledVector(b.v, dt);
    }
    for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
      const A = bodies[i], B = bodies[j]; if (A.hidden || B.hidden || !A.placed || !B.placed) continue;
      tmp.subVectors(B.p, A.p); const d = tmp.length(); const min = (A.radius * A.a.size + B.radius * B.a.size) * 0.6;
      if (d > 0 && d < min) {
        tmp.multiplyScalar(1 / d); const push = (min - d) * 0.5;
        A.p.addScaledVector(tmp, -push); B.p.addScaledVector(tmp, push);
        const rv = tmp.dot(rel.subVectors(B.v, A.v));
        if (rv < 0) { A.v.addScaledVector(tmp, rv * 0.7); B.v.addScaledVector(tmp, -rv * 0.7); A.spinV += rv * 0.006; B.spinV -= rv * 0.006; A.tiltV[1] += rv * 0.003; B.tiltV[1] -= rv * 0.003; }
      }
    }
  }
  const proj = new THREE.Vector3(), q = new THREE.Quaternion(), qs = new THREE.Quaternion(), e3 = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0);
  function sync() {
    for (const b of bodies) {
      if (b.hidden || !b.mesh) continue;
      b.mesh.position.copy(b.p);
      e3.set(b.tilt[0], 0, b.tilt[1]); q.setFromEuler(e3); qs.setFromAxisAngle(UP, b.spin);
      b.mesh.quaternion.copy(q).multiply(qs);
      proj.copy(b.p).project(camera);
      const scale = camera.position.z / (camera.position.z - b.p.z);
      b.screen = [(proj.x + 1) / 2 * state.w, (1 - proj.y) / 2 * state.h, b.a.size * 0.5 * scale];
    }
  }
  let hovered = null;
  function hover() {
    if (!o.onHover) return;
    let best = null, bd = 1e9;
    if (ptr.inside) for (const b of bodies) { if (b.hidden || !b.placed) continue; const d = Math.hypot(b.screen[0] - ptr.x, b.screen[1] - ptr.y); if (d < b.screen[2] * 0.85 && d < bd) { bd = d; best = b; } }
    if (best !== hovered) { hovered = best; if (!best) o.onHover(null); }
    if (best) o.onHover({ label: best.label, index: best.i, x: best.screen[0], y: best.screen[1], r: best.screen[2] });
  }
  function draw() { sync(); if (o.contactShadow !== false && (!lite || state.frames % 2 === 0 || !state.running)) renderShadow(); renderer.render(scene, camera); }
  function renderOnce() { if (state.ready && state.built) draw(); }

  // ---- loop: starts once built and visible (and armed by startAt), pauses off screen and in hidden tabs.
  function frame(now) {
    state.raf = 0;
    if (!state.visible || document.hidden || reduceMQ.matches || !state.built) { state.running = false; return; }
    if (!state.started) {
      if (!state.armed || !state.gate) { state.running = false; return; }
      state.started = true; state.t0 = now; if (posters) takeOver(now); else place(); o.onStart?.();
    }
    // fixed small physics steps, so a slow device sees the same motion at fewer frames, not slow motion
    const dt = Math.min(0.12, Math.max(1 / 240, (now - (state.last || now)) / 1000 || 1 / 60));
    state.last = now;
    const n = Math.ceil(dt / (1 / 60));
    for (let i = 0; i < n; i++) step(dt / n, now - (n - 1 - i) * (dt / n) * 1000);
    hover();
    if (state.frames % renderEvery === 0 || state.handing) draw();
    if (state.handing) { state.handing = false; posters.hide(); } // the poster goes in the same frame the mesh appears
    state.frames++;
    if (state.frames > 30) { // adaptive resolution: DPR 1 through the opening, then up to the screen's if frames hold
      state.slow = state.slow * 0.95 + (dt > 1 / 45 ? 0.05 : 0);
      const want = Math.min(o.maxDpr, devicePixelRatio || 1);
      if (now - state.t0 > 2600 && state.dpr < want && state.slow < 0.08 && !state.lockDpr) { state.dpr = Math.min(want, state.dpr + 0.5); renderer.setPixelRatio(state.dpr); renderer.setSize(state.w, state.h, false); state.slow = 0.2; }
      else if (state.slow > 0.6 && state.dpr > 1) { state.dpr = Math.max(1, state.dpr - 0.25); renderer.setPixelRatio(state.dpr); renderer.setSize(state.w, state.h, false); state.slow = 0.3; state.lockDpr = true; }
    }
    state.running = true; state.raf = requestAnimationFrame(frame);
  }
  function wake() { if (!state.raf && state.ready && state.built && state.visible && !document.hidden && !reduceMQ.matches) { state.last = 0; state.raf = requestAnimationFrame(frame); } }
  state.dpr = Math.min(1, o.maxDpr, devicePixelRatio || 1);
  const ro = new ResizeObserver((ents) => { const r = ents[0].contentRect; resize(Math.round(r.width), Math.round(r.height)); box = null; wake(); });
  ro.observe(canvas);
  const io = new IntersectionObserver((ents) => {
    const e = ents[ents.length - 1];
    state.visible = e.isIntersecting;
    if (e.isIntersecting && e.intersectionRatio >= o.startAt * 0.98) state.armed = true;
    if (state.visible) wake();
  }, { threshold: [0, o.startAt || 0.01, 0.5, 1] });
  io.observe(canvas);
  const onVis = () => wake();
  document.addEventListener('visibilitychange', onVis);
  const onReduce = () => { layoutBodies(true); place(); renderOnce(); wake(); };
  reduceMQ.addEventListener?.('change', onReduce);
  // set-up waits until the canvas is near the viewport, so a stage further down never competes with the opening
  const near = new IntersectionObserver((ents) => { if (ents.some((e) => e.isIntersecting)) { near.disconnect(); setup(); } }, { rootMargin: o.setupMargin ?? '60% 0px' });
  near.observe(canvas);

  return {
    renderer, scene, camera, bodies,
    relayout() { layoutBodies(false); wake(); },
    replay() { place(); wake(); },
    destroy() { ro.disconnect(); io.disconnect(); near.disconnect(); cancelAnimationFrame(state.raf); removeEventListener('pointermove', onMove); removeEventListener('pointerdown', onMove); removeEventListener('scroll', onScroll); document.removeEventListener('pointerleave', onLeave); document.removeEventListener('visibilitychange', onVis); reduceMQ.removeEventListener?.('change', onReduce); renderer.dispose(); },
  };
}

// ---------- the poster phase (no three.js, compositor-only) ---------------------------------------
// Each object can bring a pre-rendered poster: a transparent WebP of the same model at its rest angle
// (spin 0) with its shadow. Posters are placed by the same layout(), fly in on a spring curve with WAAPI
// transforms (cheap at any CPU), drift, and hand over to the live meshes once three.js has built.
// poster: { src: an image URL (e.g. the poster file in assets), span } — span = poster side ÷ (object height × the render's perspective factor).
function springCurve(k = 13, c = 5.4, n = 48) {
  // the same damped spring the live arrival uses, sampled into a CSS linear() easing
  let x = 0, v = 0; const dt = 1 / 240, xs = [0]; let t = 0;
  while (t < 4 && !(t > 0.3 && Math.abs(1 - x) < 0.0015 && Math.abs(v) < 0.01)) { v += ((1 - x) * k - v * c) * dt; x += v * dt; t += dt; xs.push(x); }
  const pts = []; for (let i = 0; i <= n; i++) pts.push(+xs[Math.round(i / n * (xs.length - 1))].toFixed(4));
  pts[n] = 1; return { easing: `linear(${pts.join(', ')})`, ms: Math.round(t * 1000) };
}
function posterLayer(canvas, o) {
  const specs = (o.objects || []).map((s) => s.poster || null);
  if (o.posters === false || !o.layout || !specs.some(Boolean)) return null;
  const fov = o.fov ?? 18, fromOf = (w, h) => (typeof o.arriveFrom === 'function' ? o.arriveFrom(w, h) : o.arriveFrom) ?? [1.2, -0.3], delay = o.posterDelay ?? 450, stagger = o.posterStagger ?? 230;
  const spring = springCurve(o.posterStiffness ?? 13, o.posterDamping ?? 5.4);
  // shadows live on their own layer under every object: a floating object casts its silhouette on the page
  // (offset away from the key light, upper left), an object with a `ground` line gets a contact shadow there
  const shLayer = document.createElement('div'); shLayer.className = 'h3d-shadows'; shLayer.setAttribute('aria-hidden', 'true');
  const layer = document.createElement('div'); layer.className = 'h3d-posters'; layer.setAttribute('aria-hidden', 'true');
  canvas.insertAdjacentElement('afterend', layer); layer.insertAdjacentElement('beforebegin', shLayer);
  const items = specs.map((p, i) => {
    if (!p) return null;
    const pos = document.createElement('div'), drift = document.createElement('div'), img = new Image();
    pos.className = 'h3d-poster'; drift.className = 'h3d-poster__drift'; img.className = 'h3d-poster__img';
    img.alt = ''; img.decoding = 'async'; if (o.posterLoading) img.loading = o.posterLoading; img.src = p.src;
    drift.append(img); pos.append(drift); layer.append(pos);
    // tumble frames (poster.turn): the same render pitched through ±(frames−1)/2 × step degrees, two stacked
    // tiles cross-blended, shown only while the object is turning in depth
    const mkTurn = (cls) => { const t = document.createElement('div'); t.className = cls; t.append(document.createElement('i'), document.createElement('i')); return t; };
    const turn = p.turn ? mkTurn('h3d-turn') : null; if (turn) drift.append(turn);
    // the cast shadow is the same poster, painted as its own silhouette by CSS (black, blurred, at the theme's
    // shadow strength): no canvas read-back, so it works from file:// too, and the decode stays off the main thread
    const sh = document.createElement('div'), shDrift = document.createElement('div'), shBody = document.createElement('div'), shImg = new Image();
    sh.className = 'h3d-shadow'; shDrift.className = 'h3d-shadow__drift'; shBody.className = 'h3d-shadow__body'; shImg.className = 'h3d-shadow__img';
    shImg.alt = ''; shImg.decoding = 'async'; if (o.posterLoading) shImg.loading = o.posterLoading; shImg.src = p.src;
    shBody.append(shImg); shDrift.append(shBody); sh.append(shDrift); shLayer.append(sh);
    const shTurn = p.turn ? mkTurn('h3d-turn h3d-shadow__turn') : null; if (shTurn) shBody.append(shTurn);
    return { p, i, pos, drift, img, sh, shDrift, shBody, turn, shTurn, turnReady: false, rest: null, hidden: false, anims: [] };
  });
  // the tumble sheets load after the flight has landed, decoded off the main thread before they are used
  function loadTurns() {
    for (const it of items) {
      if (!it || !it.turn || it.turnReady || gone) continue;
      const T = it.p.turn, im = new Image(); im.decoding = 'async'; im.src = T.src;
      im.decode().then(() => {
        if (gone) return;
        const cols = T.cols || T.frames, rows = Math.ceil(T.frames / cols);
        for (const el of [...it.turn.children, ...it.shTurn.children]) { el.style.backgroundImage = `url("${T.src}")`; el.style.backgroundSize = `${cols * 100}% ${rows * 100}%`; }
        Object.assign(it, { turnReady: true, tCols: cols, tRows: rows, tKey: '' });
      }, () => {});
    }
  }
  let w = 0, h = 0, visible = false, armed = false, played = false, gone = false, resolveLanded;
  const landed = new Promise((r) => { resolveLanded = r; });
  function layout() {
    if (w < 2 || h < 2 || gone) return;
    const L = o.layout(w, h), dist = (h / 2) / Math.tan(fov * Math.PI / 360);
    for (const it of items) {
      if (!it) continue;
      const a = L[it.i] || {}; it.hidden = !!a.hidden; it.pos.style.display = it.sh.style.display = it.hidden ? 'none' : '';
      if (it.hidden) continue;
      const z = a.z ?? a.size * 0.6, k = dist / (dist - z), side = it.p.span * a.size * k;
      const x = w / 2 + (a.x - w / 2) * k, y = h / 2 + (a.y - h / 2) * k; // where the live mesh projects
      it.rest = { x, y }; it.rad = a.size * k * 0.5; it.from = a.from || null; it.zr = z;
      it.pos.style.width = it.pos.style.height = `${side.toFixed(1)}px`;
      it.pos.style.transform = `translate3d(${(x - side / 2).toFixed(1)}px, ${(y - side / 2).toFixed(1)}px, 0)`;
      it.ground = a.ground ?? null;
      it.sh.classList.toggle('is-ground', it.ground != null);
      if (it.ground != null) {
        // contact shadow: a soft ellipse on the line the object stands on, as wide as its body
        const gw = it.rad * (a.footWidth ?? 1.15), gh = Math.max(6, it.rad * 0.16);
        it.sh.style.width = `${gw.toFixed(1)}px`; it.sh.style.height = `${gh.toFixed(1)}px`;
        it.sh.style.transform = `translate3d(${(x - gw / 2).toFixed(1)}px, ${(it.ground - gh / 2).toFixed(1)}px, 0)`;
      } else {
        // cast shadow on the page plane: unscaled by perspective (it lies on the page), pushed down-right by height
        const ss = it.p.span * a.size, off = o.shadowOffset ?? [0.13, 0.21];
        const sx = a.x + 6 + z * off[0], sy = a.y + 10 + z * off[1];
        it.sh.style.width = it.sh.style.height = `${ss.toFixed(1)}px`;
        it.sh.style.transform = `translate3d(${(sx - ss / 2).toFixed(1)}px, ${(sy - ss / 2).toFixed(1)}px, 0)`;
        it.sh.style.setProperty('--sh-blur', `${(ss * 0.032).toFixed(1)}px`);
      }
    }
  }
  // decode before the first frame shows them (a first-use decode at full size stalls the flight), but never wait
  // longer than posterWait: the first screen must move early
  function play() {
    if (played || gone || w < 2) return; played = true;
    const shown = items.filter((it) => it && !it.hidden);
    Promise.race([Promise.all(shown.map((it) => it.img.decode().catch(() => {}))), new Promise((r) => setTimeout(r, o.posterWait ?? 700))])
      .then(() => { if (!gone) fly(); });
  }
  function fly() {
    layer.classList.add('is-on'); shLayer.classList.add('is-on');
    const still = reduceMQ.matches, runs = [], from = fromOf(w, h);
    for (const it of items) {
      if (!it || it.hidden || still) continue;
      const f = it.from || from, kk = it.from ? 0.3 : (it.i % 3) / 3, sx = f[0] * w + (kk - 0.3) * w * 0.25, sy = f[1] * h - (kk - 0.3) * h * 0.2;
      const dx = sx - it.rest.x, dy = sy - it.rest.y, rot = (it.i % 2 ? -1 : 1) * 34, at = delay + it.i * stagger;
      const a = it.img.animate([{ transform: `translate3d(${dx.toFixed(0)}px, ${dy.toFixed(0)}px, 0) rotate(${rot}deg) scale(1.06)` }, { transform: 'none' }],
        { duration: spring.ms, easing: spring.easing, delay: at, fill: 'backwards' });
      runs.push(a.finished.catch(() => {}));
      // the shadow comes with it: a ground shadow grows in as the object lands, a cast shadow travels with it
      const sa = it.ground != null
        ? it.shBody.animate([{ opacity: 0, transform: 'scale(0.4)' }, { opacity: 1, transform: 'none' }], { duration: spring.ms * 0.7, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', delay: at + spring.ms * 0.18, fill: 'backwards' })
        : it.shBody.animate([{ transform: `translate3d(${(dx * 1.1).toFixed(0)}px, ${(dy * 1.1).toFixed(0)}px, 0) rotate(${rot}deg)`, opacity: 0 }, { opacity: 1, offset: 0.4 }, { transform: 'none', opacity: 1 }],
          { duration: spring.ms, easing: spring.easing, delay: at, fill: 'backwards' });
      it.anims.push(a, sa);
      const d = o.drift ?? 14, ph = it.i * 1.7;
      if (!d) continue;
      const kf = (m) => [
        { transform: 'translate3d(0, 0, 0)' },
        { transform: `translate3d(${(Math.sin(ph) * d * m).toFixed(1)}px, ${(-Math.cos(ph) * d * 0.8 * m).toFixed(1)}px, 0)` },
        { transform: `translate3d(${(-Math.cos(ph) * d * 0.7 * m).toFixed(1)}px, ${(Math.sin(ph) * d * 0.6 * m).toFixed(1)}px, 0)` },
      ];
      const dt = { duration: 7000 + it.i * 1100, delay: at + spring.ms * 0.6, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' };
      it.anims.push(it.drift.animate(kf(1), dt));
      if (it.ground == null) it.anims.push(it.shDrift.animate(kf(0.82), dt));
    }
    Promise.all(runs).then(() => resolveLanded());
    landed.then(idle).then(loadTurns);
  }
  let off = null, top = 0, box = null;
  // ---- poster tier physics: same feel as the live stage (spring to rest + drift, pointer push and flick,
  // soft collisions, scroll lift), written as transforms on the drift wrappers; no layout reads in frames.
  // Depth without a mesh: a push or flick drives the object back toward the page (z), so it shrinks a little,
  // rocks a few degrees and its shadow closes in, sharpens and darkens, then it springs back out.
  function physics() {
    const st = items.filter(Boolean), d = o.drift ?? 14, rise = o.scroll ? (o.scrollRise ?? 0.3) : 0;
    const ptr = { x: -9999, y: -9999, vx: 0, vy: 0, t: 0, inside: false };
    let sy = scrollY, kick = 0, raf = 0, last = 0, hovered = null;
    for (const it of st) {
      const m = new DOMMatrix(getComputedStyle(it.drift).transform);
      it.anims.forEach((a) => { if (a.effect?.getTiming().iterations === Infinity) a.cancel(); });
      Object.assign(it, { ox: m.e, oy: m.f, vx: 0, vy: 0, r: 0, vr: 0, z: 0, vz: 0, pt: 0, vpt: 0, turning: false, ph: it.i * 17.3 });
      it.drift.style.transform = `translate3d(${m.e}px, ${m.f}px, 0)`;
    }
    const measure = () => { box = layer.getBoundingClientRect(); top = box.top + scrollY; };
    measure();
    const onMove = (e) => {
      if (!box) measure();
      const x = e.clientX - box.left, y = e.clientY - box.top, t = performance.now();
      if (ptr.t && t - ptr.t < 200) { const dt = Math.max(8, t - ptr.t) / 1000; ptr.vx = ptr.vx * 0.4 + 0.6 * (x - ptr.x) / dt; ptr.vy = ptr.vy * 0.4 + 0.6 * (y - ptr.y) / dt; } else ptr.vx = ptr.vy = 0;
      Object.assign(ptr, { x, y, t, inside: x >= 0 && y >= 0 && x <= box.width && y <= box.height });
      if (reduceMQ.matches) hover();
    };
    // a tap (touch, pen) knocks the object under the finger back toward the page: a phone has no hover sweep
    const onDown = (e) => {
      onMove(e);
      if (e.pointerType === 'mouse' || !ptr.inside) return;
      let best = null, bd = 1e9;
      for (const it of st) { if (it.hidden) continue; const dx = it.rest.x + it.ox - ptr.x, dy = it.rest.y + it.oy - ptr.y, dd = Math.hypot(dx, dy); if (dd < it.rad * 0.8 && dd < bd) { bd = dd; best = it; best.tdx = dx; best.tdy = dy; } }
      if (!best) return;
      const u = best.tdy / (best.rad || 1), v = best.tdx / (best.rad || 1);
      best.vz -= 160; best.vpt -= (u >= 0 ? 1 : -1) * (260 + 160 * Math.abs(u)); best.vr += v * 30; best.vx += v * 140; best.vy += u * 90;
      wake();
    };
    const onLeave = () => { ptr.inside = false; ptr.x = ptr.y = -9999; hover(); };
    const onScroll = () => { kick += scrollY - sy; sy = scrollY; box = null; };
    function hover() {
      if (!o.onHover) return;
      let best = null, bd = 1e9;
      if (ptr.inside) for (const it of st) { if (it.hidden) continue; const dd = Math.hypot(it.rest.x + it.ox - ptr.x, it.rest.y + it.oy - ptr.y); if (dd < it.rad * 0.85 && dd < bd) { bd = dd; best = it; } }
      if (best !== hovered) { hovered = best; if (!best) o.onHover(null); }
      if (best) o.onHover({ label: o.objects[best.i].label || '', index: best.i, x: best.rest.x + best.ox, y: best.rest.y + best.oy, r: best.rad });
    }
    function step(dt, t) {
      const lift = rise ? Math.max(0, Math.min(1.2, (sy - top) / Math.max(1, h))) * h * rise : 0;
      const k2 = Math.max(-80, Math.min(80, kick)); kick = 0;
      ptr.vx *= Math.pow(0.02, dt); ptr.vy *= Math.pow(0.02, dt);
      for (const it of st) {
        if (it.hidden) continue;
        const tt = t + it.ph;
        const tx = Math.sin(tt * 0.41) * d + Math.sin(tt * 0.17) * d * 0.7, ty = -Math.cos(tt * 0.33) * d * 0.9 - lift * (0.7 + (it.i % 3) * 0.25);
        it.vx += ((tx - it.ox) * 10 - it.vx * 4.4) * dt; it.vy += ((ty - it.oy) * 10 - it.vy * 4.4) * dt;
        const cx = it.rest.x + it.ox, cy = it.rest.y + it.oy;
        if (ptr.inside) {
          const dx = cx - ptr.x, dy = cy - ptr.y, dd = Math.hypot(dx, dy), reach = it.rad * 1.3 + 50;
          if (dd < reach) {
            const f = (1 - dd / reach) ** 2, nx = dx / (dd || 1), ny = dy / (dd || 1);
            it.vx += nx * f * 1100 * dt; it.vy += ny * f * 1100 * dt; it.vr += nx * f * 40 * dt; it.vz -= f * 140 * dt; it.vpt += ny * f * 420 * dt;
            const sp = Math.hypot(ptr.vx, ptr.vy);
            if (sp > 60 && dd < it.rad * 1.1) {
              const j = Math.min(1, sp / 2000) * f;
              it.vx += ptr.vx * j * 4 * dt; it.vy += ptr.vy * j * 4 * dt;
              it.vr += (ptr.vx * dy - ptr.vy * dx) / (it.rad || 1) * j * 0.5 * dt; it.vz -= sp * j * 1.6 * dt;
              it.vpt += (ptr.vy * 0.7 + Math.abs(ptr.vx) * 0.5 * (dy < 0 ? -1 : 1)) * j * 14 * dt; // knocked over in depth
            }
          }
        }
        if (k2) { it.vr += k2 * 0.06 * (it.i % 2 ? 1 : -1); it.vz += Math.abs(k2) * 0.4; it.vpt += k2 * 0.25 * (it.i % 2 ? -1 : 1); }
        const wob = d ? Math.cos(tt * 0.53) * 2 : 0;
        it.vr += ((wob - it.r) * 30 - it.vr * 7) * dt; it.r += it.vr * dt; it.r = Math.max(-11, Math.min(11, it.r));
        it.vz += ((0 - it.z) * 16 - it.vz * 5.5) * dt; it.z += it.vz * dt; it.z = Math.max(-70, Math.min(30, it.z));
        // pitch: an underdamped spring, so a knocked object rocks through its tumble frames and settles upright
        it.vpt += ((0 - it.pt) * 22 - it.vpt * 3.4) * dt; it.pt += it.vpt * dt;
        if (Math.abs(it.pt) > 50) { it.pt = Math.sign(it.pt) * 50; it.vpt *= -0.4; }
        it.ox += it.vx * dt; it.oy += it.vy * dt;
        // walls: nothing leaves the frame, a hard flick bounces off the edge (never closer than its rest)
        const rr = it.rad * 0.6, m = o.wallPad ?? 8, L = lift * (0.7 + (it.i % 3) * 0.25);
        const x0 = Math.min(m + rr, it.rest.x), x1 = Math.max(w - m - rr, it.rest.x), y0 = Math.min(m + rr, it.rest.y), y1 = Math.max(h - m - rr, it.rest.y);
        const cx2 = it.rest.x + it.ox, cy2 = it.rest.y + it.oy + L;
        if (cx2 > x1) { it.ox = x1 - it.rest.x; if (it.vx > 0) { it.vx *= -0.45; it.vpt -= it.vx * 0.08; } }
        else if (cx2 < x0) { it.ox = x0 - it.rest.x; if (it.vx < 0) { it.vx *= -0.45; it.vpt += it.vx * 0.08; } }
        if (cy2 > y1) { it.oy = y1 - it.rest.y - L; if (it.vy > 0) it.vy *= -0.45; }
        else if (cy2 < y0) { it.oy = y0 - it.rest.y - L; if (it.vy < 0) it.vy *= -0.45; }
      }
      for (let a = 0; a < st.length; a++) for (let b = a + 1; b < st.length; b++) {
        const A = st[a], B = st[b]; if (A.hidden || B.hidden) continue;
        let dx = B.rest.x + B.ox - A.rest.x - A.ox, dy = B.rest.y + B.oy - A.rest.y - A.oy; const dd = Math.hypot(dx, dy), min = (A.rad + B.rad) * 0.6;
        if (dd > 0 && dd < min) {
          dx /= dd; dy /= dd; const push = (min - dd) * 0.5;
          A.ox -= dx * push; A.oy -= dy * push; B.ox += dx * push; B.oy += dy * push;
          const rv = dx * (B.vx - A.vx) + dy * (B.vy - A.vy);
          if (rv < 0) { A.vx += dx * rv * 0.7; A.vy += dy * rv * 0.7; B.vx -= dx * rv * 0.7; B.vy -= dy * rv * 0.7; A.vr += rv * 0.06; B.vr -= rv * 0.06; A.vz += rv * 0.3; B.vz += rv * 0.3; A.vpt += rv * 0.25; B.vpt -= rv * 0.25; }
        }
      }
    }
    function draw() {
      for (const it of st) {
        if (it.hidden) continue;
        const sc = 1 + it.z / Math.max(200, it.zr * 2.4);
        it.drift.style.transform = `translate3d(${it.ox.toFixed(1)}px, ${it.oy.toFixed(1)}px, 0) rotate(${it.r.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
        if (it.turnReady) {
          const on = it.turning ? Math.abs(it.pt) > 1.5 || Math.abs(it.vpt) > 10 : Math.abs(it.pt) > 4;
          if (on !== it.turning) { it.turning = on; it.pos.classList.toggle('is-turning', on); it.sh.classList.toggle('is-turning', on); }
          if (on) {
            const T = it.p.turn, c = (T.frames - 1) / 2, f = Math.max(0, Math.min(T.frames - 1, c + it.pt / T.step)), k0 = Math.floor(f), fr = Math.round((f - k0) * 20) / 20;
            const key = `${k0}:${fr}`;
            if (key !== it.tKey) {
              it.tKey = key;
              const at = (k) => `${((k % it.tCols) / Math.max(1, it.tCols - 1) * 100).toFixed(3)}% ${(Math.floor(k / it.tCols) / Math.max(1, it.tRows - 1) * 100).toFixed(3)}%`;
              for (const t of [it.turn, it.shTurn]) { t.children[0].style.backgroundPosition = at(k0); t.children[1].style.backgroundPosition = at(Math.min(T.frames - 1, k0 + 1)); t.children[1].style.opacity = fr; }
            }
          }
        }
        if (it.ground != null) {
          // standing objects: the contact shadow stays on the line, follows sideways and fades as the object leaves it
          const up = Math.max(0, -it.oy);
          it.shDrift.style.transform = `translate3d(${it.ox.toFixed(1)}px, 0, 0) scale(${(1 + up / 400).toFixed(3)})`;
          it.shDrift.style.opacity = Math.max(0, 1 - up / 90).toFixed(3);
        } else {
          // height above the page = rest height + z: the shadow's offset, size and softness follow it
          const hz = Math.max(0.15, 1 + it.z / Math.max(60, it.zr)), off = o.shadowOffset ?? [0.13, 0.21];
          const ex = it.zr * off[0] * (hz - 1), ey = it.zr * off[1] * (hz - 1);
          it.shDrift.style.transform = `translate3d(${(it.ox * 0.82 + ex).toFixed(1)}px, ${(it.oy * 0.82 + ey).toFixed(1)}px, 0) rotate(${it.r.toFixed(2)}deg) scale(${(0.9 + 0.1 * hz).toFixed(3)})`;
          it.shDrift.style.opacity = Math.min(1, 1 / (0.35 + 0.65 * hz)).toFixed(3); // 1 at rest; a lifted object's shadow fades
        }
      }
    }
    function frame(now) {
      raf = 0;
      if (gone || !visible || document.hidden || reduceMQ.matches) return;
      const t = now / 1000; let dt = last ? Math.min(0.1, t - last) : 1 / 60; last = t;
      while (dt > 1e-4) { const h1 = Math.min(dt, 1 / 60); step(h1, t); dt -= h1; } // fixed substeps: slow devices see normal-speed motion
      draw();
      hover();
      raf = requestAnimationFrame(frame);
    }
    wake = () => { if (!raf && !gone && visible && !document.hidden && !reduceMQ.matches) { last = 0; raf = requestAnimationFrame(frame); } };
    const onVis = () => wake();
    if (o.pointer !== false) { addEventListener('pointermove', onMove, { passive: true }); addEventListener('pointerdown', onDown, { passive: true }); document.addEventListener('pointerleave', onLeave); }
    addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll, { passive: true }); document.addEventListener('visibilitychange', onVis);
    reduceMQ.addEventListener?.('change', onVis);
    wake();
    return () => { cancelAnimationFrame(raf); removeEventListener('pointermove', onMove); removeEventListener('pointerdown', onDown); document.removeEventListener('pointerleave', onLeave); removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll); document.removeEventListener('visibilitychange', onVis); reduceMQ.removeEventListener?.('change', onVis); };
  }
  let wake = () => {};
  const ro = new ResizeObserver((e) => { const r = e[0].contentRect; w = Math.round(r.width); h = Math.round(r.height); layout(); box = null; if (visible && armed) play(); });
  ro.observe(canvas);
  const io = new IntersectionObserver((ents) => {
    const e = ents[ents.length - 1]; visible = e.isIntersecting;
    if (visible && e.intersectionRatio >= (o.startAt || 0) * 0.98) armed = true;
    if (visible && armed) play();
    wake();
  }, { threshold: [0, o.startAt || 0.01, 0.5, 1] });
  io.observe(canvas);
  return {
    landed, relayout: layout,
    // the visual centre and in-plane turn of each poster right now (read once, at the handover)
    handover() {
      return items.map((it) => {
        if (!it || it.hidden || !it.rest) return null;
        const m1 = new DOMMatrix(getComputedStyle(it.drift).transform), m2 = new DOMMatrix(getComputedStyle(it.img).transform);
        return { x: it.rest.x + m1.e + m2.e, y: it.rest.y + m1.f + m2.f, rot: Math.atan2(m2.b, m2.a) };
      });
    },
    // at the hand-over the live meshes cast their own shadow on the page; contact shadows on a ground line stay
    hide() {
      if (gone) return; gone = true; layer.remove(); for (const it of items) it?.anims.forEach((a) => a.cancel());
      if (!items.some((it) => it && !it.hidden && it.ground != null)) shLayer.remove();
      ro.disconnect(); io.disconnect(); off?.();
    },
    destroy() { this.hide(); shLayer.remove(); },
    // poster tier: the posters stay and become the objects (spring physics on their transforms)
    interactive() { landed.then(() => { if (!gone) off = physics(); }); },
  };
}

// ---------- the public stage --------------------------------------------------------------------
// Synchronous: posters (if given) play at once; the live stage is built when three.js has loaded.
function createObjectStage(canvas, opts = {}) {
  const posters = posterLayer(canvas, opts);
  let dead = false;
  // until the live renderer owns it, keep the empty canvas's buffer matched to its box (no stretched 300×150)
  const fit = new ResizeObserver((e) => {
    if (api.live) return fit.disconnect();
    const r = e[0].contentRect, d = Math.min(2, Math.max(1, devicePixelRatio || 1));
    if (r.width > 1 && r.height > 1) { canvas.width = Math.round(r.width * d); canvas.height = Math.round(r.height * d); }
  });
  fit.observe(canvas);
  const api = {
    live: null, posters,
    relayout() { api.live ? api.live.relayout() : posters?.relayout(); },
    replay() { api.live?.replay(); },
    destroy() { dead = true; fit.disconnect(); posters?.destroy(); api.live?.destroy(); },
  };
  // quality 'auto' on a software renderer (no GPU) keeps the pre-rendered posters as the objects: they carry the
  // physical look the live 'lite' tier can't, at a fraction of the cost. 'poster' forces it; 'high'/'lite' go live.
  // The renderer probe (a throwaway WebGL context, ~40 ms on a slow CPU) waits until the opening is over.
  const q = opts.quality ?? 'auto';
  const goPoster = () => { api.tier = 'poster'; posters.interactive(); return null; };
  const goLive = () => { api.tier = 'live'; return loadThree().then(() => { if (!dead) api.live = liveStage(canvas, opts, posters); return api.live; }, () => null); };
  if (posters && q === 'poster') { api.ready = Promise.resolve(goPoster()); return api; }
  if (!posters || q !== 'auto') { api.ready = goLive(); return api; }
  api.tier = 'pending';
  api.ready = firstPaint()
    .then((fp) => new Promise((r) => setTimeout(r, Math.max(0, fp + startMs - performance.now()))))
    .then(idle)
    .then(() => (dead ? null : softwareGL() ? goPoster() : goLive()));
  return api;
}

// Global handle (the gallery inlines this file): demos read window.Hero3DObjects or wait for 'hero3d:ready'.
window.Hero3DObjects = { createObjectStage, vessel, profileFrom, makeMaterial, loadThree };
dispatchEvent(new Event('hero3d:ready'));
})();

// construction-reveal: an object shown being built as you scroll.
// Setting-out drawing -> scanned points -> white-hot -> lit material, with one part dropped in
// last and a temporary support struck away. Three.js 0.187 (import map: "three", "three/addons/").
//
//   <script src="./pattern.js"></script>  then, in a later script:
//   window.ConstructionReveal.init(document.querySelector('.cr'), { model: { plan, build }, beats: [...] });
//
// root      .cr section (tall; its .cr__stage is sticky). Needs .cr__canvas inside the stage.
// model     plan()                    -> plain data, no Three: parts, guides, support, accent, frame (see README)
//           build(THREE, kit, plan)   -> sets part.geometry on every plan part; may return { materials, onTheme }
// beats     [{ at: 0..1 }] progress at which each .cr__beat caption takes over (same order as the DOM)
// timeline  optional overrides of TL below (progress ranges of each stage)
// onUpdate  optional (state, api) => void, called when the visible state changes (for readouts)
// returns   api: { plan, parts, state, ready (Promise), kick(), destroy() }. destroy() removes every
//           listener and observer, stops the loop and disposes the renderer (for routers / re-mounts).
//
// A smooth first two seconds: the opening drawing is an SVG projected through the same camera as the
// 3D scene, drawn with CSS. Three is loaded, the parts built and the shaders compiled only once that
// drawing has settled (or the reader scrolls), then the canvas takes over under a cross-fade.
// A classic script (module scripts can't load from file://); Three arrives by dynamic import,
// which still resolves through the page's import map.
(() => {
let THREE, LineSegments2, LineSegmentsGeometry, LineMaterial, MeshSurfaceSampler;
async function loadThree() {
  if (THREE) return;
  const [t, a, b, c, d] = await Promise.all([
    import('three'), import('three/addons/lines/LineSegments2.js'), import('three/addons/lines/LineSegmentsGeometry.js'),
    import('three/addons/lines/LineMaterial.js'), import('three/addons/math/MeshSurfaceSampler.js'),
  ]);
  THREE = t; LineSegments2 = a.LineSegments2; LineSegmentsGeometry = b.LineSegmentsGeometry; LineMaterial = c.LineMaterial; MeshSurfaceSampler = d.MeshSurfaceSampler;
}

const TL = {
  scan: [0.06, 0.27],    // points condense onto the parts that exist
  support: [0.24, 0.34], // the temporary support draws in
  set: [0.28, 0.62],     // parts become solid, in their `order`
  turn: [0.30, 0.74],    // camera: elevation -> three-quarter view
  drop: [0.63, 0.73],    // the last part drops into place
  strike: [0.77, 0.90],  // support lowers and fades
  accent: [0.80, 0.95],  // the accent line draws
};

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ramp = (p, [a, b]) => clamp01((p - a) / (b - a));
const smooth = (t) => t * t * (3 - 2 * t);
const unsmooth = (d) => 0.5 - Math.sin(Math.asin(1 - 2 * clamp01(d)) / 3); // inverse of smooth
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;
const rad = (d) => (d * Math.PI) / 180;
const nextTask = () => new Promise((r) => setTimeout(r, 0));
const whenIdle = (fn, timeout = 400) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout }) : setTimeout(fn, 1));

function cssVar(el, name, fallback) {
  const v = getComputedStyle(el).getPropertyValue(name).trim();
  return v || fallback;
}

// Polylines [{ pts: [[x,y,z], ...], from, to }] -> flat segments, each with its [start, end] in the
// drawing (0..1), spread along the polyline's length so it draws from its first point to its last.
function flatten(lines = []) {
  const seg = [], ord = [];
  for (const l of lines) {
    // a line may be many short strokes (`subs`: coursing, hatching): they follow one another through [from, to]
    const polys = l.subs || [l.pts], n = polys.length;
    polys.forEach((P, k) => {
      const from = n > 1 ? l.from + (l.to - l.from) * (k / n) * 0.6 : l.from, to = n > 1 ? from + (l.to - l.from) * 0.4 : l.to;
      let total = 0;
      for (let i = 1; i < P.length; i++) total += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]);
      let acc = 0;
      for (let i = 1; i < P.length; i++) {
        const a = P[i - 1], b = P[i], len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        seg.push(a[0], a[1], a[2], b[0], b[1], b[2]);
        ord.push(from + (to - from) * (acc / (total || 1)), from + (to - from) * ((acc + len) / (total || 1)));
        acc += len;
      }
    });
  }
  return { segments: new Float32Array(seg), order: new Float32Array(ord) };
}

// A part's outline edges: front and back face polygons and the lines along its listed corners.
function partEdges(face, depth, corners = []) {
  const z = depth / 2 + 0.004, e = [];
  for (let i = 0; i < face.length; i++) {
    const a = face[i], b = face[(i + 1) % face.length];
    e.push(a[0], a[1], z, b[0], b[1], z, a[0], a[1], -z, b[0], b[1], -z);
  }
  corners.forEach((k) => { const a = face[k]; e.push(a[0], a[1], z, a[0], a[1], -z); });
  return new Float32Array(e);
}

// Order segments along a sweep so a drawing grows outward (by `key` per segment midpoint).
function orderSegments(segments, key, spread = 1) {
  const n = segments.length / 6; const keys = new Float32Array(n);
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < n; i++) {
    const o = i * 6;
    const k = key((segments[o] + segments[o + 3]) / 2, (segments[o + 1] + segments[o + 4]) / 2, (segments[o + 2] + segments[o + 5]) / 2);
    keys[i] = k; lo = Math.min(lo, k); hi = Math.max(hi, k);
  }
  const order = new Float32Array(n * 2); const span = hi - lo || 1; const seg = 0.12 * spread;
  for (let i = 0; i < n; i++) {
    const s = ((keys[i] - lo) / span) * (1 - seg);
    order[i * 2] = s; order[i * 2 + 1] = s + seg;
  }
  return order;
}

// The camera for progress p, as plain numbers: the 3D scene and the SVG opening share it.
function cameraPose(frame, tl, p, W, H, { drift = 0, driftPitch = 0 } = {}) {
  const tq = easeInOut(ramp(p, tl.turn));
  const e = frame.elevation, q = frame.threeQuarter;
  const portrait = W < H * 0.9;
  const narrow = portrait ? 0 : Math.max(0, (frame.wideAspect ?? 1.6) - W / H); // squarer landscape: smaller, further right
  const yaw = rad(lerp(e.yaw, q.yaw, tq) + drift + ramp(p, tl.strike) * (frame.finalYaw ?? -6));
  const pitch = rad(lerp(e.pitch, q.pitch, tq) + driftPitch);
  const fov = lerp(e.fov, q.fov, tq);
  // distance so the object's frame radius fits the narrower side (the turned view sits a little further off)
  const fit = frame.radius * (portrait
    ? lerp(frame.phoneFit ?? 1.05, frame.phoneFitTurned ?? frame.phoneFit ?? 1.05, tq)
    : lerp(frame.fit ?? 1.25, frame.fitTurned ?? frame.fit ?? 1.25, tq) * (1 + narrow * 1.1));
  const vfov = rad(fov) / 2, hfov = Math.atan(Math.tan(vfov) * (W / H));
  const dist = (fit / Math.tan(Math.min(vfov, hfov))) * lerp(1, frame.closer ?? 0.92, ramp(p, tl.strike));
  const t = frame.target;
  const pos = [t[0] + Math.sin(yaw) * Math.cos(pitch) * dist, t[1] + Math.sin(pitch) * dist, t[2] + Math.cos(yaw) * Math.cos(pitch) * dist];
  // compose: shift the object right on wide screens, up on tall ones
  return { pos, target: t, fov, ox: portrait ? 0 : -((frame.shiftX ?? 0.12) + narrow * 0.25) * W, oy: portrait ? (frame.shiftY ?? 0.16) * H : 0 };
}

// World point -> CSS px, matching PerspectiveCamera.lookAt + setViewOffset(W, H, ox, oy, W, H).
function projector(pose, W, H) {
  const [px, py, pz] = pose.pos, [tx, ty, tz] = pose.target;
  let f = [tx - px, ty - py, tz - pz]; const fl = Math.hypot(...f); f = f.map((v) => v / fl);
  let r = [-f[2], 0, f[0]]; const rl = Math.hypot(...r); r = r.map((v) => v / rl); // f x up
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const kt = Math.tan(rad(pose.fov) / 2), ka = kt * (W / H);
  return ([x, y, z]) => {
    const d = [x - px, y - py, z - pz];
    const cz = d[0] * f[0] + d[1] * f[1] + d[2] * f[2];
    const cx = d[0] * r[0] + d[1] * r[1] + d[2] * r[2], cy = d[0] * u[0] + d[1] * u[1] + d[2] * u[2];
    return [((cx / (cz * ka) + 1) / 2) * W - pose.ox, ((1 - cy / (cz * kt)) / 2) * H - pose.oy];
  };
}

// The opening, as SVG: guides and each part's front outline, drawn with CSS on the same schedule the
// 3D lines use (a path's [from, to] in the drawing, through the same smoothstep clock).
function makeSketch(stage, plan, frame, tl, { drawMs, lineWidth, still }) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'cr__sketch'); svg.setAttribute('aria-hidden', 'true');
  const items = [];
  const add = (pts, from, to, closed, opacity, wash) => {
    const t0 = 150 + unsmooth(from) * drawMs, t1 = 150 + unsmooth(Math.min(1, to)) * drawMs;
    items.push({ pts, closed, t0, t1, opacity, wash });
  };
  const zFront = Math.max(...(plan.guides || []).filter((l) => l.keep && l.subs && !l.grow).flatMap((l) => l.subs.flatMap((P) => P.map((q) => q[2]))));
  (plan.guides || []).forEach((l) => {
    if (l.grow) return; // drawn later, by scroll
    const o = 0.9 * (l.keep || 1);
    // the opening is an elevation: of a kept drawing it shows only what faces us (lines behind the mid-plane
    // are hidden by the scene's own walls once it is 3D)
    if (l.subs) items.push({ subs: l.keep ? l.subs.filter((P) => P.every((q) => q[2] > zFront - 0.02)) : l.subs, t0: 150 + unsmooth(l.from) * drawMs, t1: 150 + unsmooth(Math.min(1, l.to)) * drawMs, opacity: o, guide: l });
    else { add(l.pts, l.from, l.to, false, o); items[items.length - 1].guide = l; }
  });
  plan.parts.forEach((p) => {
    const z = p.position[2] + p.depth / 2 + 0.004, lift = p.drop || [0, 0, 0]; // a dropping part waits above its slot
    const d0 = p.drawAt ?? 0, d1 = d0 + (p.drawSpan ?? 0.25);
    const at = (zz) => ([x, y]) => [x + p.position[0] + lift[0], y + p.position[1] + lift[1], zz + lift[2]];
    add(p.face.map(at(z)), d0, d1, true, 0.95, p.exists);
    items[items.length - 1].part = p; // the static tier fills this face when the part is set
    // the hidden side as the 3D lines show it: back outline and the depth edges, so the handover does not jump
    const zb = z - p.depth - 0.008, subs = [[...p.face.map(at(zb)), at(zb)(p.face[0])]];
    (p.corners || []).forEach((k) => subs.push([at(z)(p.face[k]), at(zb)(p.face[k])]));
    items.push({ subs, t0: 150 + unsmooth(d0) * drawMs, t1: 150 + unsmooth(Math.min(1, d1)) * drawMs, opacity: 0.6, back: p });
  });
  // once every line is down, the stones that survived flash white in a sweep (left to right) and keep a
  // light wash: the survey marking what is still sound. It lands after the drawing, not on top of it.
  const washed = items.filter((it) => it.wash);
  const cx = (it) => it.pts.reduce((a, q) => a + q[0], 0) / it.pts.length;
  const xs = washed.map(cx), x0 = Math.min(...xs), x1 = Math.max(...xs);
  washed.forEach((it, k) => { it.washAt = Math.max(it.t1 - 120, 150 + drawMs - 300 + ((xs[k] - x0) / ((x1 - x0) || 1)) * 520); });
  let proj = null;
  const dPts = (pts) => pts.map((q, i) => { const [x, y] = proj(q); return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; }).join('');
  const dOf = (it) => it.subs ? it.subs.map(dPts).join('') : dPts(it.pts) + (it.closed ? 'Z' : '');
  // Paths join in a few batches just before they start drawing, each as one small parse:
  // no single long task in the first two seconds.
  const live = [];
  function insert(batch, at) {
    if (!svg.isConnected && live.length) return;
    const g = document.createElementNS(NS, 'g');
    g.innerHTML = batch.map((it) => {
      // a part that exists flashes white as its outline closes, then keeps a light wash (the drawing's poché)
      const anim = still ? 'stroke-dashoffset:0' : `animation:cr-draw ${Math.max(60, Math.round(it.t1 - it.t0))}ms linear ${Math.round(it.t0 - at)}ms both` + (it.wash ? `,cr-wash 1100ms ease-out ${Math.round(it.washAt - at)}ms both` : '');
      const cls = [it.wash && 'cr__wash', it.part && 'cr__face'].filter(Boolean).join(' ');
      return `<path pathLength="1"${cls ? ` class="${cls}"` : ''} style="${anim};opacity:${it.opacity};stroke-width:${lineWidth}" d="${dOf(it)}"/>`;
    }).join('');
    svg.appendChild(g);
    [...g.children].forEach((el, k) => live.push({ el, it: batch[k] }));
  }
  function layout(W, H) {
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    proj = projector(cameraPose(frame, tl, 0, W, H), W, H);
    for (const { el, it } of live) el.setAttribute('d', dOf(it));
  }
  function start(W, H) {
    layout(W, H);
    stage.insertBefore(svg, stage.querySelector('.cr__canvas').nextSibling);
    const t = performance.now();
    const cuts = still ? [0] : [0, 450, 1050];
    const batchOf = (it) => { let k = 0; cuts.forEach((c, i) => { if (it.t0 - 100 >= c) k = i; }); return k; };
    cuts.forEach((at, k) => {
      const batch = items.filter((it) => batchOf(it) === k);
      if (!batch.length) return;
      if (!k) insert(batch, 0);
      else setTimeout(() => insert(batch, performance.now() - t), at);
    });
  }
  // The static tier (no GPU): the drawing stays the scene and scroll sets each part in it, in its order:
  // its face fills with the material colour, a dropping part slides down into its slot. No camera turn.
  function setParts(p, setAt, dropT, settledAt) {
    for (const { el, it } of live) {
      if (it.guide && !it.guide.keep) {
        // the setting-out lines fade as the build goes up, as in the 3D scene
        const gf = tl.guidesOut || [0.62, 0.8];
        el.style.opacity = (it.opacity * lerp(1, 0.25, smooth(ramp(p, [0.1, 0.4]))) * (1 - smooth(ramp(p, gf)))).toFixed(3);
      }
      const part = it.part || it.back; if (!part) continue;
      if (it.part && (!part.exists || part.yard)) {
        // a part still to set (or a recovered one coming back from the yard) fills with the material as it sets;
        // once the opening's wash sweep is over, scroll owns its fill
        if (it.wash && performance.now() > settledAt) { el.style.animation = 'none'; el.style.strokeDashoffset = '0'; }
        if (!it.wash || performance.now() > settledAt) {
          const s = setAt(part);
          el.style.fill = 'var(--p-material, var(--p-ink-soft))';
          el.style.fillOpacity = (0.1 + 0.8 * s).toFixed(3);
        }
      }
      if (part.drop && proj) {
        const [x0, y0] = proj([part.position[0] + part.drop[0], part.position[1] + part.drop[1], part.position[2] + part.drop[2]]);
        const [x1, y1] = proj(part.position);
        el.style.transform = `translate(${((x1 - x0) * dropT).toFixed(1)}px, ${((y1 - y0) * dropT).toFixed(1)}px)`;
      }
    }
  }
  return { svg, layout, start, setParts };
}

// Fat line group whose drawing-on is driven by the dash machinery: each segment carries its
// own [start,end] in 0..1, and dashSize = progress hides everything past it.
function makeLines(segments, order, { color, width, opacity = 1, depthTest = true }) {
  const g = new LineSegmentsGeometry();
  g.setPositions(segments);
  const n = segments.length / 6;
  const dist = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { dist[i * 2] = order[i * 2]; dist[i * 2 + 1] = order[i * 2 + 1]; }
  const ib = new THREE.InstancedInterleavedBuffer(dist, 2, 1);
  g.setAttribute('instanceDistanceStart', new THREE.InterleavedBufferAttribute(ib, 1, 0));
  g.setAttribute('instanceDistanceEnd', new THREE.InterleavedBufferAttribute(ib, 1, 1));
  const m = new LineMaterial({ color, linewidth: width, transparent: true, opacity, dashed: true, dashScale: 1, dashSize: 0, gapSize: 10, dashOffset: 0, depthTest, depthWrite: false });
  m.toneMapped = false; // lines keep their exact CSS colour
  const l = new LineSegments2(g, m);
  l.renderOrder = 2;
  return l;
}
const NOISE = /* glsl */`
float crHash(vec3 p){ p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float crNoise(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(crHash(i), crHash(i + vec3(1,0,0)), f.x), mix(crHash(i + vec3(0,1,0)), crHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(crHash(i + vec3(0,0,1)), crHash(i + vec3(1,0,1)), f.x), mix(crHash(i + vec3(0,1,1)), crHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
// fills each stone from its bed upward behind a ragged front: material settling, not confetti
float crField(vec3 p, vec3 l){ return clamp(0.5 + l.y * 1.5, 0.0, 1.0) * 0.62 + crNoise(p * 4.0) * 0.28 + crNoise(p * 13.0) * 0.1; }
`;

// A PBR material that dissolves in from noise with a white-hot edge, then cools.
function revealMaterial(base, glow, edge = 1.6) {
  const m = base.clone();
  const u = { uReveal: { value: 0 }, uHeat: { value: 0 }, uGlow: { value: glow } };
  m.userData.u = u;
  // keep a brand material's own shader patch (procedural surface, etc.): it runs first
  const own = Object.prototype.hasOwnProperty.call(base, 'onBeforeCompile') ? base.onBeforeCompile : null;
  const ownKey = own && base.customProgramCacheKey ? base.customProgramCacheKey() : '';
  m.customProgramCacheKey = () => 'cr-reveal' + edge + ownKey;
  m.onBeforeCompile = (s, r) => {
    if (own) own.call(base, s, r);
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 crPos; varying vec3 crLoc;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ncrPos = (modelMatrix * vec4(transformed, 1.0)).xyz; crLoc = transformed;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 crPos; varying vec3 crLoc;\nuniform float uReveal;\nuniform float uHeat;\nuniform vec3 uGlow;\n${NOISE}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float crN = crField(crPos, crLoc);
        float crT = uReveal * 1.08;
        if (crN > crT) discard;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float crEdge = 1.0 - smoothstep(0.0, 0.07, crT - crN);
        totalEmissiveRadiance += uGlow * (crEdge * (1.0 - step(1.0, uReveal)) * ${edge.toFixed(3)} + uHeat);`);
  };
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  d.customProgramCacheKey = () => 'cr-reveal-depth';
  d.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 crPos; varying vec3 crLoc;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ncrPos = (modelMatrix * vec4(transformed, 1.0)).xyz; crLoc = transformed;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 crPos; varying vec3 crLoc;\nuniform float uReveal;\n${NOISE}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n if (crField(crPos, crLoc) > uReveal * 1.08) discard;`);
  };
  return { material: m, depth: d };
}

function pointsMaterial(color) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uColor: { value: color }, uScan: { value: 0 }, uSet: { value: 0 }, uSize: { value: 2 }, uAlpha: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec3 aFrom; attribute float aDelay; attribute float aSet;
      uniform float uScan; uniform float uSet; uniform float uSize;
      varying float vA;
      void main(){
        float t = clamp((uScan - aDelay) / 0.35, 0.0, 1.0);
        float e = 1.0 - pow(1.0 - t, 3.0);
        vec3 p = position + aFrom * (1.0 - e);
        float gone = smoothstep(aSet, aSet + 0.05, uSet);
        vA = smoothstep(0.0, 0.25, t) * (1.0 - gone);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * (1.0 + (1.0 - e) * 1.5);
        if (vA <= 0.001) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uAlpha; varying float vA;
      void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); if (d > 0.5) discard;
        gl_FragColor = vec4(uColor, vA * uAlpha * smoothstep(0.5, 0.2, d));
        #include <colorspace_fragment>
      }`,
  });
}

// The ground: a survey grid and the brand's own ground lines (a stream, a kerb, a plot edge), fading
// out with distance from the object and spreading outward as the camera turns off the elevation.
function terrainMaterial(color, centre, radius) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uColor: { value: color }, uCentre: { value: centre }, uRadius: { value: radius }, uReveal: { value: 0 }, uAlpha: { value: 0.3 } },
    vertexShader: /* glsl */`
      attribute float aW; varying vec2 vXZ; varying float vW;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vXZ = w.xz; vW = aW; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform vec2 uCentre; uniform float uRadius; uniform float uReveal; uniform float uAlpha;
      varying vec2 vXZ; varying float vW;
      void main(){ float r = length(vXZ - uCentre);
        float a = uAlpha * vW * (1.0 - smoothstep(uRadius * 0.3, uRadius, r)) * (1.0 - smoothstep(uReveal - 0.8, uReveal, r));
        if (a < 0.004) discard;
        gl_FragColor = vec4(uColor, a);
        #include <colorspace_fragment>
      }`,
  });
}

function terrainGeometry(t, centre) {
  const pos = [], w = [];
  const R = t.radius, step = t.grid || 0.5;
  const push = (a, b, k) => { pos.push(...a, ...b); w.push(k, k); };
  for (let v = -R; v <= R + 1e-6; v += step) {
    const h = Math.sqrt(Math.max(0, R * R - v * v));
    push([centre[0] + v, 0, centre[2] - h], [centre[0] + v, 0, centre[2] + h], 1);
    push([centre[0] - h, 0, centre[2] + v], [centre[0] + h, 0, centre[2] + v], 1);
  }
  (t.lines || []).forEach((l) => { for (let i = 1; i < l.pts.length; i++) push(l.pts[i - 1], l.pts[i], l.weight ?? 2.5); });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 1));
  return g;
}

// No GPU (software GL: SwiftShader, llvmpipe) or no WebGL at all: the lit, shadowed scene would scroll at
// 5–6 fps with a multi-second task at the first scroll, so the static tier keeps the SVG drawing instead.
function softwareGL() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2', { failIfMajorPerformanceCaveat: true }) || c.getContext('webgl', { failIfMajorPerformanceCaveat: true });
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
  } catch (e) { return true; }
}

function initConstructionReveal(root, opts = {}) {
  const stage = root.querySelector('.cr__stage');
  const canvas = root.querySelector('.cr__canvas');
  const beatEls = [...root.querySelectorAll('.cr__beat')];
  const tl = { ...TL, ...(opts.timeline || {}) };
  const beats = opts.beats || beatEls.map((_, i) => ({ at: i / beatEls.length }));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const drawMs = opts.drawMs || 2600, lineWidth = opts.lineWidth || 1.15;
  const thin = () => (stage.clientWidth < 700 ? 0.8 : 1); // a phone shows the drawing smaller: a finer pen
  const plan = opts.model.plan();
  const frame = plan.frame;
  const parts = plan.parts;
  // tier: 'live' (Three), 'static' (the SVG drawing, set by scroll) or 'auto' (static on software GL / no WebGL)
  const tier = opts.tier === 'live' || opts.tier === 'static' ? opts.tier : (softwareGL() ? 'static' : 'live');
  const state = { tier, p: 0, target: 0, drawn: 0, t0: performance.now(), visible: false, running: false, ready: false, dirty: true, needsShadow: true, beat: -1, set: 0, setCount: 0, driftT: 0 };
  const api = { plan, parts, state };
  const off = []; let dead = false; // destroy(): everything added to the page is undone through `off`
  const watch = (o, target, init) => { o.observe(target, init); off.push(() => o.disconnect()); return o; };
  const listen = (t, type, fn, o) => { t.addEventListener?.(type, fn, o); off.push(() => t.removeEventListener?.(type, fn, o)); };
  let W = 0, H = 0;
  const hasBox = () => stage.clientWidth > 0 && stage.clientHeight > 0;

  // --- progress from scroll, captions (these work before Three arrives) ------------------------
  function readScroll() {
    const r = root.getBoundingClientRect();
    const total = root.offsetHeight - stage.offsetHeight;
    state.target = total > 0 ? clamp01(-r.top / total) : 0;
  }
  function beatFor(p) { let b = 0; beats.forEach((x, i) => { if (p >= x.at) b = i; }); return b; }
  function showBeat(i) {
    if (i === state.beat) return;
    beatEls.forEach((el, k) => { el.classList.toggle('is-active', k === i); el.classList.toggle('is-past', k < i); el.setAttribute('aria-hidden', k === i ? 'false' : 'true'); });
    state.beat = i;
  }
  readScroll();
  const startTarget = state.target;
  state.p = state.target;
  showBeat(beatFor(state.target));

  // --- the SVG opening -------------------------------------------------------------------------
  // Played only for a reader arriving at the top with motion allowed; otherwise the 3D scene loads at once.
  let sketch = null;
  const sketchOn = opts.sketch !== false && startTarget < 0.04;
  let fresh = true;
  function startSketch() {
    W = stage.clientWidth; H = stage.clientHeight;
    sketch = makeSketch(stage, plan, frame, tl, { drawMs, lineWidth: lineWidth * thin(), still: reduce.matches || (state.tier === 'static' && !sketchOn) });
    sketch.start(W, H);
    state.t0 = performance.now();
    state.drawn = 1; // the 3D lines take over fully drawn
  }

  // --- Three, the scene, the loop: loaded after the opening drawing settles ---------------------
  let booted = null;
  const boot = () => {
    if (state.tier === 'static') return Promise.resolve(api);
    if (!booted) booted = run().catch((e) => { console.warn('construction-reveal: 3D unavailable, the drawing stays', e); goStatic(); return api; });
    return booted;
  };

  // --- the static tier: the drawing is the scene ------------------------------------------------
  // the same clock as the 3D scene: set = ramp(p, tl.set), each part sets over setWindow from its order
  const setWindow = opts.setWindow || 0.14;
  const rvOf = (pt, p) => (pt.drop ? ramp(p, [tl.drop[0] - 0.09, tl.drop[0] + 0.01]) : clamp01((ramp(p, tl.set) - (pt.order ?? 0)) / setWindow));
  const setAt = (pt) => smooth(rvOf(pt, state.target));
  function paintStatic() {
    if (!sketch) return;
    const landed = ramp(state.target, tl.drop);
    sketch.setParts(state.target, setAt, 1 - Math.pow(1 - landed, 2.4), state.t0 + drawMs + 1500);
    // readouts read part.rv and state.setCount as in the 3D scene: a dropped part counts once it has landed
    let setCount = 0;
    for (const pt of parts) { const rv = rvOf(pt, state.target); pt.rv = pt.drop && landed < 1 ? Math.min(rv, 0.99) : rv; if (pt.rv >= 0.999) setCount++; }
    state.setCount = setCount; state.p = state.target;
    root.style.setProperty('--cr-p', state.target.toFixed(4));
    showBeat(beatFor(state.target));
    opts.onUpdate?.(state, api);
  }
  function goStatic() {
    if (dead) return;
    state.tier = 'static'; state.ready = false;
    root.classList.remove('is-live'); root.classList.add('is-static');
    if (!sketch && hasBox()) { startSketch(); state.sketched = true; }
    paintStatic();
  }

  async function run() {
    if (!hasBox()) await new Promise((res) => { const ro = watch(new ResizeObserver(() => { if (hasBox()) { ro.disconnect(); res(); } }), stage); });
    await loadThree();
    await nextTask();
    if (dead) return api;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    off.push(() => { renderer.dispose(); scene?.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => m.dispose()); }); });
    renderer.debug.checkShaderErrors = false; // no synchronous link-status reads on first draw
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = opts.exposure ?? 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(18, 1, 0.1, 200);
    const colors = {};
    const readColors = () => {
      colors.line = new THREE.Color(cssVar(root, '--p-line', '#f3f1ea'));
      colors.accent = new THREE.Color(cssVar(root, '--p-accent', '#d9a24c'));
      colors.glow = new THREE.Color(cssVar(root, '--p-glow', '#fff4e0'));
      colors.ground = new THREE.Color(cssVar(root, '--p-ground', '#a3abb3'));
      colors.theme = document.documentElement.dataset.theme || 'light';
      // the canvas is the sheet itself: it clears to the stage's plain colour, opaque, so its lines and
      // shadows never sit half-transparent over the page. A stage with an image behind it stays see-through.
      const st = getComputedStyle(stage), bg = st.backgroundColor.match(/[\d.]+/g) || [];
      const plain = opts.opaque !== false && st.backgroundImage === 'none' && bg.length >= 3 && (bg[3] === undefined || +bg[3] === 1);
      if (plain) renderer.setClearColor(new THREE.Color().setRGB(bg[0] / 255, bg[1] / 255, bg[2] / 255, THREE.SRGBColorSpace), 1);
      else renderer.setClearColor(0x000000, 0);
    };
    readColors();
    const target = new THREE.Vector3(...frame.target);
    const kit = { renderer, scene, camera, colors, yieldTask: nextTask, api };
    Object.assign(api, { scene, camera, renderer, colors });
    const built = (await opts.model.build(THREE, kit, plan)) || {};
    await nextTask(); if (dead) return api;

    // lines: guides (setting-out), per-part outlines, the support, the accent
    const lineW = () => lineWidth * thin() * Math.max(1, renderer.getPixelRatio()); // below DPR 1 keep device-px width, or the lines go grey
    // guides: the setting-out (fades once the stones go up) and, with `keep` (an ink strength 0..1), the
    // context drawn around the object, which stays at full ink: the place as a measured drawing
    const gl = flatten((plan.guides || []).filter((l) => !l.keep));
    const guide = gl.segments.length ? makeLines(gl.segments, gl.order, { color: colors.line, width: 1 }) : null;
    if (guide) scene.add(guide);
    // (`grow: [p0, p1]`: a kept drawing that draws itself in by scroll instead of in the opening)
    const keyOf = (l) => l.keep + '|' + (l.grow || '');
    const kept = [...new Set((plan.guides || []).filter((l) => l.keep).map(keyOf))].map((key) => {
      const ls = plan.guides.filter((l) => l.keep && keyOf(l) === key), f = flatten(ls);
      const l = makeLines(f.segments, f.order, { color: colors.line, width: 1 }); l.userData.ink = ls[0].keep; l.userData.grow = ls[0].grow; scene.add(l);
      return l;
    });
    const partGroup = new THREE.Group(); scene.add(partGroup);
    const glowColor = colors.glow.clone();
    // the drawing's wash on each part that exists, matching the SVG opening; it gives way to the scan
    const washA = parseFloat(cssVar(root, '--p-wash', '0.1')) || 0;
    const washMat = new THREE.MeshBasicMaterial({ color: colors.line, transparent: true, opacity: washA, depthWrite: false, toneMapped: false });
    parts.forEach((p, i) => {
      p.index ??= i;
      p.pos = new THREE.Vector3(...p.position);
      p.dropV = p.drop ? new THREE.Vector3(...p.drop) : null;
      p.holder = new THREE.Group(); p.holder.position.copy(p.pos); partGroup.add(p.holder);
      // a part with a `yard` place waits there, solid, and travels to its slot when it sets: its drawing stays in the slot
      if (p.yard) { p.slot = new THREE.Group(); p.slot.position.copy(p.pos); partGroup.add(p.slot); }
      const host = p.slot || p.holder;
      const edges = partEdges(p.face, p.depth, p.corners);
      const order = orderSegments(edges, plan.edgeKey || ((x, y) => y), 0.5);
      const d0 = p.drawAt ?? 0, d1 = d0 + (p.drawSpan ?? 0.25);
      for (let k = 0; k < order.length; k++) order[k] = d0 + order[k] * (d1 - d0);
      p.lines = makeLines(edges, order, { color: colors.line, width: 1 });
      host.add(p.lines);
      if (p.exists && washA > 0) {
        const sg = new THREE.ShapeGeometry(new THREE.Shape(p.face.map(([x, y]) => new THREE.Vector2(x, y))));
        sg.translate(0, 0, p.depth / 2 + 0.003);
        p.wash = new THREE.Mesh(sg, washMat); p.wash.renderOrder = 1;
        host.add(p.wash);
      }
    });
    let support = null, accent = null;
    if (plan.support) { const s = flatten(plan.support.lines); support = makeLines(s.segments, s.order, { color: colors.line, width: 1 }); scene.add(support); }
    if (plan.accent) { const a = flatten(plan.accent.lines); accent = makeLines(a.segments, a.order, { color: colors.accent, width: 2.4, depthTest: false }); accent.renderOrder = 5; scene.add(accent); }

    // lights: one warm key with shadows, a little cold fill; the brand's build adds the environment
    const key = new THREE.DirectionalLight(0xfff1dc, opts.keyIntensity ?? 2.8);
    key.position.copy(target).add(new THREE.Vector3(...(plan.keyFrom || [-6, 9, 7])));
    key.castShadow = true;
    key.shadow.mapSize.set(plan.shadowRadius ? 2048 : 1024, plan.shadowRadius ? 2048 : 1024);
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
    const sc = key.shadow.camera; const R = plan.shadowRadius ?? frame.radius * 1.5; sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 1; sc.far = 40;
    key.target.position.copy(target);
    scene.add(key, key.target);
    const fill = new THREE.HemisphereLight(0xdfe6ee, 0x6b6e70, 0.15); scene.add(fill);
    Object.assign(api, { key, fill });
    let terrain = null;
    if (plan.terrain) {
      terrain = new THREE.LineSegments(terrainGeometry(plan.terrain, frame.target), terrainMaterial(colors.line.clone(), new THREE.Vector2(target.x, target.z), plan.terrain.radius));
      terrain.position.y = (plan.groundY ?? 0) + 0.003; terrain.renderOrder = 1; terrain.frustumCulled = false;
      scene.add(terrain);
    }
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.3, transparent: true }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = plan.groundY ?? 0; ground.receiveShadow = true;
    if (plan.shadowGround !== false) scene.add(ground); // a brand ground that takes its own shadows sets shadowGround: false
    api.ground = ground;

    // solids, then the scanned points on the parts that exist
    const mats = built.materials ? await built.materials(THREE, kit) : {};
    parts.forEach((p) => {
      const base = p.material || mats.default || new THREE.MeshStandardMaterial({ color: 0x9a9a9a, roughness: 0.8 });
      const { material, depth } = revealMaterial(base, glowColor, 1.6 * (opts.glow ?? 1));
      p.mesh = new THREE.Mesh(p.geometry, material);
      p.mesh.customDepthMaterial = depth;
      p.mesh.castShadow = true; p.mesh.receiveShadow = true; p.mesh.visible = false;
      p.holder.add(p.mesh);
    });
    if (built.extras) built.extras(THREE, kit, mats, parts).forEach((o) => scene.add(o));
    await nextTask(); if (dead) return api;
    const pos = [], from = [], delay = [], setAt = [];
    const tmp = new THREE.Vector3(); const per = opts.pointsPerPart ?? 420;
    parts.forEach((p) => {
      if (!p.exists || !per) return;
      const s = new MeshSurfaceSampler(new THREE.Mesh(p.sampleGeometry || p.geometry)).build();
      for (let k = 0; k < per; k++) {
        s.sample(tmp); tmp.add(p.pos);
        pos.push(tmp.x, tmp.y, tmp.z);
        const a = Math.random() * Math.PI * 2, r = 0.4 + Math.random() * 1.6;
        from.push(Math.cos(a) * r, (Math.random() - 0.3) * 1.2, Math.sin(a) * r * 0.6);
        delay.push(clamp01((tmp.x - target.x) / (frame.radius * 2) + 0.5) * 0.6 + Math.random() * 0.05);
        setAt.push(p.order);
      }
    });
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    pg.setAttribute('aFrom', new THREE.Float32BufferAttribute(from, 3));
    pg.setAttribute('aDelay', new THREE.Float32BufferAttribute(delay, 1));
    pg.setAttribute('aSet', new THREE.Float32BufferAttribute(setAt, 1));
    const points = new THREE.Points(pg, pointsMaterial(colors.line.clone()));
    points.frustumCulled = false; points.renderOrder = 3;
    if (per) scene.add(points); api.points = points;

    // --- size ----------------------------------------------------------------------------------
    const dprCap = Math.min(window.devicePixelRatio || 1, 2); let dpr = dprCap, sized = [];
    function resize() {
      const w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      if (w === sized[0] && h === sized[1] && dpr === sized[2]) return; // setSize clears the canvas: only when something changed
      W = w; H = h; sized = [w, h, dpr];
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      const lw = lineW();
      [guide, support, ...kept, ...parts.map((p) => p.lines)].forEach((l) => { if (l) l.material.linewidth = lw; });
      if (accent) accent.material.linewidth = 2.4 * Math.max(1, renderer.getPixelRatio());
      points.material.uniforms.uSize.value = (W < 700 ? 1.6 : 2.0) * renderer.getPixelRatio();
      // redraw now: a cleared canvas must not wait for the loop (it may not run while hidden)
      if (state.ready) { apply(state.p, performance.now()); renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); }
      kick();
    }

    // --- camera --------------------------------------------------------------------------------
    function placeCamera(p) {
      const t = state.driftT, still = reduce.matches;
      const pose = cameraPose(frame, tl, p, W, H, {
        drift: still ? 0 : (Math.sin(t * 0.00021) * 0.9 + Math.sin(t * 0.00013) * 0.5) * (opts.driftScale ?? 1),
        driftPitch: still ? 0 : Math.sin(t * 0.00017) * 0.35 * (opts.driftScale ?? 1),
      });
      camera.fov = pose.fov;
      camera.position.set(...pose.pos);
      camera.lookAt(target);
      camera.setViewOffset(W, H, pose.ox, pose.oy, W, H);
      camera.updateProjectionMatrix();
    }

    // --- apply the state for progress p --------------------------------------------------------
    function apply(p, now) {
      const draw = state.drawn;
      const scan = ramp(p, tl.scan);
      const set = ramp(p, tl.set);
      const strike = easeInOut(ramp(p, tl.strike));
      state.set = set;
      if (guide) {
        guide.material.dashSize = draw * 1.0001;
        const gf = tl.guidesOut || [0.62, 0.8];
        guide.material.opacity = lerp(0.9, 0.22, smooth(ramp(p, [0.1, 0.4]))) * (1 - smooth(ramp(p, gf)));
        guide.visible = guide.material.opacity > 0.01;
      }
      for (const l of kept) {
        const g = l.userData.grow ? smooth(ramp(p, l.userData.grow)) : draw;
        l.material.dashSize = g * 1.0001; l.material.opacity = 0.9 * l.userData.ink; l.visible = g > 0;
      }
      washMat.opacity = washA * (1 - smooth(ramp(p, [0.02, 0.18])));
      let setCount = 0;
      parts.forEach((pt) => {
        let rv = clamp01((set - pt.order) / (opts.setWindow || 0.14)), settled = rv;
        if (pt.yard) {
          const L = W < H * 0.9 && pt.yardNarrow ? pt.yardNarrow : pt.yard;
          const e = easeInOut(rv), lift = Math.sin(Math.PI * e) * (plan.yardLift ?? 1);
          pt.holder.position.set(lerp(L[0], pt.pos.x, e), lerp(L[1], pt.pos.y, e) + lift, lerp(L[2], pt.pos.z, e));
          pt.holder.rotation.z = lerp(L[3] || 0, 0, e);
          pt.appear = clamp01((scan - (pt.yardAt ?? 0)) / 0.3); pt.travel = e;
          rv = rv > 0 ? 1 : pt.appear;
        }
        // drop: the last part waits above its slot, sets, then falls in
        if (pt.dropV) {
          const d = ramp(p, tl.drop);
          const fall = 1 - Math.pow(d, 2.4);
          pt.holder.position.copy(pt.pos).addScaledVector(pt.dropV, fall);
          rv = ramp(p, [tl.drop[0] - 0.09, tl.drop[0] + 0.01]);
          pt.impact = d >= 1 ? Math.max(0, 1 - (p - tl.drop[1]) / 0.05) : 0;
          pt.landed = d >= 1;
        }
        const lm = pt.lines.material;
        lm.dashSize = draw * 1.0001;
        const base = pt.exists ? lerp(0.95, 0.5, smooth(scan)) : 0.95;
        lm.opacity = base * (1 - smooth(clamp01(((pt.yard ? settled : rv) - 0.35) / 0.65)) * 0.92);
        pt.lines.visible = lm.opacity > 0.01 && draw > (pt.drawAt ?? 0);
        pt.mesh.visible = rv > 0.001;
        if (pt.wash) pt.wash.visible = washMat.opacity > 0.002;
        const u = pt.mesh.material.userData.u;
        u.uReveal.value = easeOut(rv);
        u.uHeat.value = (1 - smooth(clamp01((rv - 0.1) / 0.6))) * (opts.heat ?? 0.22) * (rv > 0 ? 1 : 0) + (pt.impact || 0) * 0.35 * (opts.glow ?? 1);
        // a dropped part counts as set (state.setCount, part.rv) only once it has landed, not while it hangs above its slot
        pt.rv = pt.yard ? settled : pt.dropV && !pt.landed ? Math.min(rv, 0.99) : rv;
        if (pt.rv >= 0.999) setCount++;
      });
      state.setCount = setCount;
      const pu = points.material.uniforms; pu.uScan.value = scan * 1.4; pu.uSet.value = set; pu.uAlpha.value = 0.9;
      points.visible = per > 0 && scan > 0 && set < 1;
      if (support) {
        const show = ramp(p, tl.support);
        support.material.dashSize = show * 1.0001;
        const solid = ramp(p, [tl.support[1], tl.support[1] + 0.05]); // a brand's solid support takes over from its lines
        support.material.opacity = 0.9 * lerp(1, plan.support.fade ?? 1, solid) * (1 - strike);
        support.position.y = -strike * (plan.support.lower ?? 0.35);
        support.visible = show > 0 && strike < 1;
      }
      if (terrain) {
        const u = terrain.material.uniforms, gr = ramp(p, tl.ground || [tl.turn[0], tl.turn[0] + 0.3]);
        u.uReveal.value = easeOut(gr) * (plan.terrain.radius + 1); terrain.visible = gr > 0;
      }
      if (accent) { const t = ramp(p, tl.accent); accent.material.dashSize = t * 1.0001; accent.visible = t > 0; }
      // the brand's own extras (ground, water, a solid support) follow the same clock
      built.update?.(p, { tl, ramp, smooth, easeOut, strike, set, scan, now, ground: ramp(p, tl.ground || [tl.turn[0], tl.turn[0] + 0.3]), support: tl.support ? ramp(p, tl.support) : 0 });
      placeCamera(p);
    }

    // --- loop ----------------------------------------------------------------------------------
    // Renders only while something changes: scroll catching up, the idle drift.
    // On a device that can't hold the frame rate the resolution steps down, then the drift stops.
    let last = 0, slow = 0, frames = 0, drawnAt = 0;
    state.drift = !reduce.matches && opts.drift !== false;
    const minDpr = 0.75;
    function tick(now) {
      if (dead) { state.running = false; return; }
      const gap = now - last, dt = Math.min(64, gap); last = now;
      if (!state.sketched && !reduce.matches && opts.sketch === false && fresh) state.drawn = smooth(clamp01((now - state.t0 - 150) / drawMs));
      const opening = state.drawn < 1 && !reduce.matches && now - state.t0 < drawMs + 300; // GL draw-on (sketch: false)
      const k = 1 - Math.exp(-Math.min(250, gap) / 140); // real elapsed time: a slow frame still catches up
      const before = state.p;
      state.p = reduce.matches ? state.target : state.p + (state.target - state.p) * k;
      if (Math.abs(state.target - state.p) < 0.0004) state.p = state.target;
      const moving = Math.abs(before - state.p) > 1e-5;
      if (state.drift) state.driftT += dt;
      if (moving) state.needsShadow = true;
      // on a device too slow for the drift at full rate it keeps going at a few frames a second
      const live = opening || moving || state.dirty || (state.drift && (!state.throttled || now - drawnAt > 140));
      if (live) {
        apply(state.p, now);
        if (state.needsShadow) { renderer.shadowMap.needsUpdate = true; state.needsShadow = false; }
        renderer.render(scene, camera); drawnAt = now;
      }
      state.dirty = false;
      showBeat(beatFor(state.p));
      opts.onUpdate?.(state, api);
      if (live && !state.throttled) {
        frames++; if (dt > 24) slow++;
        if (frames >= 24) {
          if (slow > 8) { if (dpr > minDpr) { dpr = Math.max(minDpr, dpr - 0.25); resize(); } else state.throttled = true; }
          frames = 0; slow = 0;
        }
      }
      if (state.visible && !document.hidden && (opening || moving || state.drift)) requestAnimationFrame(tick);
      else state.running = false;
    }
    function kick() { state.dirty = true; if (!dead && !state.running && state.visible && !document.hidden) { state.running = true; last = performance.now(); requestAnimationFrame(tick); } }
    api.kick = kick;

    resize();
    watch(new ResizeObserver(resize), stage);
    readScroll();
    if (reduce.matches) state.p = state.target;
    apply(state.p, performance.now());
    if (renderer.compileAsync) { try { await renderer.compileAsync(scene, camera); } catch { /* compiles on first draw */ } }
    if (dead) return api;
    renderer.shadowMap.needsUpdate = true; state.needsShadow = false;
    renderer.render(scene, camera);

    if (dead) return api;
    watch(new IntersectionObserver((es) => { state.visible = es[0].isIntersecting; if (state.visible) kick(); }, { threshold: 0 }), stage);
    listen(document, 'visibilitychange', kick);
    listen(reduce, 'change', kick);
    watch(new MutationObserver(() => {
      readColors();
      [guide, support, ...kept, ...parts.map((p) => p.lines)].forEach((l) => l && l.material.color.copy(colors.line));
      if (accent) accent.material.color.copy(colors.accent);
      washMat.color.copy(colors.line);
      points.material.uniforms.uColor.value.copy(colors.line);
      if (terrain) { terrain.material.uniforms.uColor.value.copy(colors.line); terrain.material.uniforms.uAlpha.value = colors.theme === 'dark' ? 0.18 : 0.3; }
      glowColor.copy(colors.glow);
      built.onTheme?.(colors, kit);
      state.needsShadow = true; kick();
    }), document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    built.onTheme?.(colors, kit);
    if (terrain) terrain.material.uniforms.uAlpha.value = colors.theme === 'dark' ? 0.18 : 0.3;

    // hand over: the canvas fades in over the drawing, which then leaves. Wait until the first GL frame
    // has really been presented (two animation frames; a slow GPU's first draw can stall for seconds),
    // so the drawing never gives way to a canvas that is not on screen yet.
    state.ready = true;
    await new Promise((res) => requestAnimationFrame(() => { renderer.render(scene, camera); requestAnimationFrame(res); }));
    if (dead) return api;
    state.readyAt = performance.now();
    root.classList.add('is-live');
    if (sketch) setTimeout(() => { sketch?.svg.remove(); sketch = null; }, 1450);
    kick();
    return api;
  }

  // --- start ------------------------------------------------------------------------------------
  // where the horizon sits in the opening view, as --cr-horizon (px) on the stage: a CSS backdrop drawn
  // before Three arrives lines up with the 3D sky that replaces it
  function markHorizon() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    const pose = cameraPose(frame, tl, 0, w, h), [px, py, pz] = pose.pos, [tx, , tz] = pose.target;
    const l = Math.hypot(tx - px, tz - pz) || 1;
    const y = projector(pose, w, h)([px + (tx - px) / l * 1e5, py, pz + (tz - pz) / l * 1e5])[1];
    stage.style.setProperty('--cr-horizon', `${Math.round(y)}px`);
  }
  watch(new ResizeObserver(markHorizon), stage);
  const onScroll = () => {
    readScroll();
    if (state.tier === 'static') { paintStatic(); return; }
    if (state.ready) { api.kick(); return; }
    showBeat(beatFor(state.target));
    opts.onUpdate?.(state, api);
    if (Math.abs(state.target - startTarget) > 0.01) { fresh = false; boot(); }
  };
  listen(window, 'scroll', onScroll, { passive: true });
  listen(window, 'resize', onScroll);
  const begin = () => {
    if (dead) return;
    if (state.tier === 'static') {
      root.classList.add('is-static');
      startSketch(); state.sketched = true; // still (no draw-on) when the reader arrives mid-story
      watch(new ResizeObserver(() => { if (sketch && hasBox()) { W = stage.clientWidth; H = stage.clientHeight; sketch.layout(W, H); paintStatic(); } }), stage);
      paintStatic();
      return;
    }
    if (sketchOn) {
      startSketch(); state.sketched = true;
      watch(new ResizeObserver(() => { if (sketch && hasBox()) { W = stage.clientWidth; H = stage.clientHeight; sketch.layout(W, H); } }), stage);
      setTimeout(() => whenIdle(() => { if (!dead) boot(); }), drawMs + 1300); // after the drawing and its wash sweep have settled
    } else {
      state.drawn = 1;
      if (opts.sketch === false && !reduce.matches && startTarget < 0.04) state.drawn = 0;
      boot();
    }
  };
  if (hasBox()) begin();
  else { const ro = watch(new ResizeObserver(() => { if (hasBox()) { ro.disconnect(); begin(); } }), stage); }
  api.ready = new Promise((res, rej) => { const wait = () => (booted ? booted.then(res, rej) : dead || state.tier === 'static' ? res(api) : setTimeout(wait, 100)); wait(); });
  api.destroy = () => {
    if (dead) return; dead = true; state.running = false;
    off.splice(0).reverse().forEach((f) => { try { f(); } catch { /* already gone */ } });
    if (sketch) { sketch.svg.remove(); sketch = null; }
    root.classList.remove('is-live', 'is-static'); stage.style.removeProperty('--cr-horizon'); root.style.removeProperty('--cr-p');
  };
  return api;
}

// The gallery inlines this file, so the demo reaches it through a global rather than an import.
window.ConstructionReveal = { init: initConstructionReveal, orderSegments, flatten, softwareGL };
})();

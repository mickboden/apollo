// Scrub a page's motion across the whole scroll range at desktop, laptop and phone sizes.
// The motion gate times frames; this checks that the moving idea still reads at every scroll
// position: nothing blank, nothing left hidden, and each animated layer (a scroll scene, a
// canvas, a fixed overlay) placed and legible in every frame where it shows. Writes a contact
// sheet per size so a critic can look at every frame side by side.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, toUrl, sleep } from './cdp.mjs';

export const SIZES = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'laptop', width: 1024, height: 768 },
  { name: 'phone', width: 390, height: 844, mobile: true },
];

// Thresholds, as shares of the viewport unless noted. Exported so tests and docs read the same numbers.
export const LIMITS = {
  emptyFlat: 0.94, // share of flat tiles at which a frame with (almost) no text counts as empty
  emptyText: 24, // visible characters under which a flat frame is empty
  painted: 0.0012, // share of the viewport a layer must paint to count as showing
  coverTextPx: 200, // CSS px² of a sprite's paint landing on words: about a 130px stretch of a 1.5px line
  spriteFill: 0.35, // a layer painting less of its box than this is a sprite, not a backdrop
  edgeShare: 0.22, // share of a layer's paint in the outer 1.5% band: the object is cut by the frame
  jump: 0.45, // centroid move between neighbouring samples, as a share of the viewport diagonal
  shrink: 0.12, // painted area under this share of the layer's median: the object collapses to a sliver
  revealZone: 0.7, // hidden text whose top sits below this share of the viewport height is still arriving, not missing
  revealMs: 1600, // extra wait before text left invisible in the viewport counts as a reveal that never fired
  offShare: 0.25, // a layer that shows in some frames and is broken in more than this share of them fails as half-working
  covered: 0.6, // share of the layer's on-screen box under an opaque later element: the frame is skipped, the layer is not showing
  clipVisible: 0.2, // share of a text box an overflow-clipping ancestor must leave on screen for the text to count as showing
};

// In the page: mark the animated layers. Explicit ones first ([data-motion~=scroll], [data-scroll-scene],
// [data-motion=hero]); then any visible canvas or video, and fixed or sticky media overlays.
const MARK = String.raw`(() => {
  const vw = innerWidth, vh = innerHeight;
  const visible = (el) => { const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const pinned = (el) => { for (let x = el; x && x !== document.body; x = x.parentElement) { const p = getComputedStyle(x).position; if (p === 'fixed' || p === 'sticky') return p; } return null; };
  const explicit = [...document.querySelectorAll('[data-motion~="scroll"], [data-scroll-scene], [data-motion~="hero"]')];
  const auto = [...document.querySelectorAll('canvas, video, svg, img')].filter((el) => {
    if (explicit.some((x) => x === el || x.contains(el))) return false;
    if (el.parentElement && el.parentElement.closest('svg')) return false;
    if (!visible(el)) return false;
    const r = el.getBoundingClientRect(); const area = (r.width * r.height) / (vw * vh);
    if (el.tagName === 'CANVAS' || el.tagName === 'VIDEO') return area >= 0.02;
    const p = pinned(el); return p === 'fixed' && area >= 0.05 && getComputedStyle(el).pointerEvents === 'none';
  });
  const layers = [...explicit, ...auto].filter((el, i, a) => !a.some((o, j) => j !== i && o !== el && o.contains(el) && a.indexOf(o) < i));
  const sel = (el) => el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.classList[0] ? '.' + el.classList[0] : '');
  return layers.slice(0, 6).map((el, i) => { el.setAttribute('data-apollo-layer', String(i)); return { index: i, selector: sel(el), kind: el.tagName.toLowerCase(), pinned: pinned(el), explicit: explicit.includes(el) }; });
})()`;

// In the page, at one scroll position: visible text (for empty frames and cover checks), text left
// hidden in the viewport (a reveal that never fired) and where each layer's box is.
const PROBE = String.raw`(() => {
  const vw = document.documentElement.clientWidth, vh = innerHeight;
  const ownText = (el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').replace(/\s+/g, ' ').trim();
  const skip = (el) => el.closest('[aria-hidden="true"], [inert], [hidden], dialog:not([open]), [data-apollo-layer], script, style, noscript, template');
  const effOpacity = (el) => { let o = 1; for (let x = el; x && x.nodeType === 1; x = x.parentElement) o *= +getComputedStyle(x).opacity; return o; };
  // Text an overflow-clipping ancestor cuts away (a marquee track, a closed accordion, a masked line) is not on screen.
  const clipped = (el, r) => { const a0 = r.width * r.height; for (let x = el.parentElement; x && x !== document.documentElement; x = x.parentElement) { const cs = getComputedStyle(x); if (cs.overflowX === 'visible' && cs.overflowY === 'visible' && cs.overflow !== 'clip') continue; const q = x.getBoundingClientRect(); const w = Math.min(r.right, q.right) - Math.max(r.left, q.left), h = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top); if (w <= 0 || h <= 0 || (w * h) / a0 < ${LIMITS.clipVisible}) return true; } return false; };
  let chars = 0; const texts = []; const hidden = [];
  for (const el of document.body.querySelectorAll('*')) {
    const t = ownText(el); if (t.length < 2 || skip(el)) continue;
    const cs = getComputedStyle(el); if (cs.display === 'none') continue;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const inside = r.top >= 0 && r.bottom <= vh && r.left >= 0 && r.right <= vw;
    if (r.bottom <= 0 || r.top >= vh || r.right <= 0 || r.left >= vw) continue;
    if (clipped(el, r)) continue;
    const op = effOpacity(el);
    if (cs.visibility !== 'hidden' && op >= 0.15) {
      chars += t.length;
      const range = document.createRange();
      for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent.trim()) { range.selectNodeContents(n); for (const q of range.getClientRects()) if (q.width > 2 && q.height > 2 && q.bottom > 0 && q.top < vh) texts.push([q.left, q.top, q.width, q.height, t.length]); }
    } else if (inside && t.length >= 12 && cs.visibility !== 'hidden' && cs.pointerEvents !== 'none' && r.width * r.height > 400) hidden.push({ text: t.slice(0, 48), opacity: +op.toFixed(2), top: +(r.top / vh).toFixed(2) });
  }
  const layers = [...document.querySelectorAll('[data-apollo-layer]')].map((el) => { const r = el.getBoundingClientRect(); const op = (() => { let o = 1; for (let x = el; x && x.nodeType === 1; x = x.parentElement) o *= +getComputedStyle(x).opacity; return o; })(); return { index: +el.dataset.apolloLayer, box: [r.left, r.top, r.width, r.height], inView: r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw && r.width > 0, whole: r.top >= -2 && r.left >= -2 && r.bottom <= vh + 2 && r.right <= vw + 2, opacity: +op.toFixed(2) }; });
  return { vw, vh, y: scrollY, chars, texts: texts.slice(0, 600), hidden: hidden.slice(0, 8), layers };
})()`;

// Is the layer drawn above a given point, or behind the text there? Checked with the layer
// temporarily hit-testable, so pointer-events: none overlays are seen.
const ABOVE = (index, pts) => String.raw`(() => {
  const el = document.querySelector('[data-apollo-layer="${index}"]'); if (!el) return [];
  const prev = el.style.pointerEvents; el.style.setProperty('pointer-events', 'auto', 'important');
  const out = ${JSON.stringify(pts)}.map(([x, y]) => { const stack = document.elementsFromPoint(x, y); const li = stack.findIndex((n) => n === el || el.contains(n)); if (li < 0) return false; const ti = stack.findIndex((n) => !(n === el || el.contains(n)) && [...n.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())); return ti < 0 || li < ti; });
  el.style.pointerEvents = prev; return out;
})()`;

// How much of the layer's on-screen box sits under an opaque element drawn above it (a later
// section sliding over a fixed canvas). isolate() hides everything else, so without this a covered
// layer would still be measured as if it showed. Sampled on a 7×7 grid of the visible box.
const COVER = (index) => String.raw`(() => {
  const el = document.querySelector('[data-apollo-layer="${index}"]'); if (!el) return 0;
  const r = el.getBoundingClientRect(); const vw = document.documentElement.clientWidth, vh = innerHeight;
  const x0 = Math.max(0, r.left), y0 = Math.max(0, r.top), x1 = Math.min(vw, r.right), y1 = Math.min(vh, r.bottom);
  if (x1 <= x0 || y1 <= y0) return 0;
  const opaque = (n) => { if (/^(IMG|VIDEO|CANVAS|IFRAME|PICTURE)$/.test(n.tagName)) return true; const cs = getComputedStyle(n); if (cs.backgroundImage && cs.backgroundImage !== 'none') return true; const m = cs.backgroundColor.match(/rgba?\(([^)]+)\)/); if (!m) return false; const v = m[1].split(/[ ,/]+/).filter(Boolean); return v.length < 4 || parseFloat(v[3]) >= 0.5; };
  const prev = el.style.pointerEvents; el.style.setProperty('pointer-events', 'auto', 'important');
  let n = 0, hid = 0;
  for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) {
    const x = x0 + ((i + 0.5) / 7) * (x1 - x0), y = y0 + ((j + 0.5) / 7) * (y1 - y0);
    const stack = document.elementsFromPoint(x, y); const li = stack.findIndex((m) => m === el || el.contains(m)); n++;
    if (li < 0) { hid++; continue; }
    if (stack.slice(0, li).some((m) => !m.contains(el) && opaque(m))) hid++;
  }
  el.style.pointerEvents = prev; return n ? hid / n : 0;
})()`;

// Pixel analysis runs in a second, blank page: two screenshots in, numbers out.
// Frame stats: flat share of a grid of tiles. Layer stats: the difference between the frame with and
// without the layer is the layer's paint: its share, box, centroid, paint in the edge band and over text.
const ANALYSE = (a, b, texts, vw, vh, W) => String.raw`(async () => {
  const load = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const W = ${W}, s = W / ${vw}, H = Math.round(${vh} * s);
  const px = async (src) => { const i = await load(src); const c = new OffscreenCanvas(W, H); const x = c.getContext('2d'); x.clearRect(0, 0, W, H); x.drawImage(i, 0, 0, W, H); return x.getImageData(0, 0, W, H).data; };
  const A = await px(${JSON.stringify(a)});
  const lum = (d, i) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
  const T = 16, tw = W / T, th = H / T; let flat = 0;
  for (let ty = 0; ty < T; ty++) for (let tx = 0; tx < T; tx++) { let n = 0, m = 0, q = 0; for (let y = Math.floor(ty * th); y < Math.floor((ty + 1) * th); y += 2) for (let x = Math.floor(tx * tw); x < Math.floor((tx + 1) * tw); x += 2) { const v = lum(A, (y * W + x) * 4); n++; m += v; q += v * v; } const sd = Math.sqrt(Math.max(0, q / n - (m / n) ** 2)); if (sd < 3) flat++; }
  const out = { flat: flat / (T * T) };
  ${b ? '' : 'return out;'}
  const B = await px(${JSON.stringify(b)});
  const texts = ${JSON.stringify(texts)}.map(([l, t, w, h]) => [Math.floor(l * s), Math.floor(t * s), Math.ceil((l + w) * s), Math.ceil((t + h) * s)]);
  const mask = new Uint8Array(W * H); const textMask = new Uint8Array(W * H);
  for (const [x0, y0, x1, y1] of texts) for (let y = Math.max(0, y0); y < Math.min(H, y1); y++) for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) textMask[y * W + x] = 1;
  const rows = new Float64Array(H);
  let n = 0, sx = 0, sy = 0, minx = W, miny = H, maxx = -1, maxy = -1, edge = 0, onText = 0, textArea = 0; const band = Math.max(2, Math.round(W * 0.015)); const hits = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4; const k = y * W + x; if (textMask[k]) textArea++;
    if (B[i + 3] < 40) continue;
    mask[k] = 1; rows[y]++; n++; sx += x; sy += y; if (x < minx) minx = x; if (y < miny) miny = y; if (x > maxx) maxx = x; if (y > maxy) maxy = y;
    if (x < band || y < band || x >= W - band || y >= H - band) edge++;
    if (textMask[k]) { onText++; if (hits.length < 40 && (onText % 7 === 1)) hits.push([(x + 0.5) / s, (y + 0.5) / s]); }
  }
  // Seams: rows where the page behind the layer steps from one flat colour to another (section
  // edges, a photo band starting). Row colour = median of the pixels the layer doesn't cover.
  const med = new Array(H), varr = new Float64Array(H);
  for (let y = 0; y < H; y++) { const v = []; for (let x = 0; x < W; x += 2) { const k = y * W + x; if (mask[k]) continue; const i = k * 4; v.push(A[i] * 65536 + A[i + 1] * 256 + A[i + 2]); } if (!v.length) { med[y] = null; continue; } const L = v.map((c) => 0.2126 * (c >> 16) + 0.7152 * ((c >> 8) & 255) + 0.0722 * (c & 255)); const order = L.map((l, j) => j).sort((p, q) => L[p] - L[q]); const c = v[order[order.length >> 1]]; med[y] = [c >> 16, (c >> 8) & 255, c & 255]; let m = 0, q = 0; for (const l of L) { m += l; q += l * l; } varr[y] = Math.sqrt(Math.max(0, q / L.length - (m / L.length) ** 2)); }
  const dist = (p, q) => (p && q ? Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) : 0);
  const RUN = Math.max(6, Math.round(H * 0.03));
  const stable = (y0, y1) => { if (y0 < 0 || y1 > H) return false; for (let y = y0; y < y1; y++) if (!med[y] || varr[y] > 6 || dist(med[y], med[y0]) > 10) return false; return true; };
  const seams = [];
  for (let y = RUN; y < H - RUN; y++) { if (dist(med[y - 1], med[y]) <= 24 && dist(med[y - 2], med[y + 1]) <= 24) continue; const above = stable(y - RUN, y - 1), below = stable(y + 1, y + 1 + RUN); if ((above || below) && !(seams.length && y - seams[seams.length - 1] < RUN)) seams.push(y); }
  let cum = 0; const cumRows = new Float64Array(H); for (let y = 0; y < H; y++) { cum += rows[y]; cumRows[y] = cum; }
  const straddle = n > 0 && seams.some((y) => cumRows[y] / n >= 0.15 && 1 - cumRows[y] / n >= 0.15);
  out.layer = n ? { straddle, seams: seams.map((y) => Math.round(y / s)), share: n / (W * H), box: [minx / s, miny / s, (maxx - minx + 1) / s, (maxy - miny + 1) / s], centroid: [sx / n / s, sy / n / s], edge: edge / n, onTextPx: onText / (s * s), textAreaPx: textArea / (s * s), hits } : { share: 0 };
  return out;
})()`;

// The layer alone: everything else hidden, the page background transparent, so the PNG's alpha
// channel is exactly what the layer paints at this moment (canvas, WebGL, SVG or DOM alike).
async function isolate(page, index) {
  await page.eval(`(() => { const s = document.createElement('style'); s.id = 'apollo-iso'; s.textContent = '*:not([data-apollo-layer="${index}"]):not([data-apollo-layer="${index}"] *){visibility:hidden !important} [data-apollo-layer="${index}"]{visibility:visible !important} html,body{background:transparent !important}'; document.head.appendChild(s); return true; })()`);
  await page.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  try {
    await sleep(60);
    return 'data:image/png;base64,' + (await page.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data;
  } finally {
    await page.send('Emulation.setDefaultBackgroundColorOverride', {});
    await page.eval(`(() => { document.getElementById('apollo-iso')?.remove(); return true; })()`);
  }
}

const shot = async (page) => 'data:image/jpeg;base64,' + (await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 70, captureBeyondViewport: false })).data;
const frame = () => new Promise((r) => setTimeout(r, 0));

// Judge one size's samples. Pure, so tests can feed it numbers.
export function judgeSamples(samples, layers, { size, limits = LIMITS } = {}) {
  const findings = [];
  const add = (rule, at, detail) => findings.push({ rule, size, at, detail });
  const pct = (y, max) => (max > 0 ? Math.round((y / max) * 100) : 0);
  for (const s of samples) {
    const where = `${pct(s.y, s.maxScroll)}% (y=${Math.round(s.y)})`;
    if (s.flat >= limits.emptyFlat && s.chars < limits.emptyText && !s.layersShowing) add('empty-frame', where, `the frame at ${where} is blank: ${Math.round(s.flat * 100)}% of it is flat and ${s.chars} characters show. A pinned stage or a reveal that has not drawn yet; every scroll position needs something placed`);
    const hidden = s.hidden.filter((h) => h.top === undefined || h.top < limits.revealZone);
    if (hidden.length) add('hidden-content', where, `${hidden.length} text block(s) sit in the viewport but stay invisible after scrolling stopped (${hidden.slice(0, 2).map((h) => `"${h.text}" at opacity ${h.opacity}`).join(', ')}): a reveal that never fired at this size or position`);
  }
  for (const L of layers) {
    const rows = samples.map((s) => ({ s, l: s.layers[L.index] })).filter((r) => r.l && r.l.inView);
    const showing = rows.filter((r) => r.l.paint && r.l.paint.share >= limits.painted && (r.l.covered ?? 0) < limits.covered);
    if (!showing.length) continue;
    const areas = showing.map((r) => r.l.paint.share).sort((a, b) => a - b);
    const median = areas[Math.floor(areas.length / 2)];
    const off = new Set();
    let prev = null;
    for (const r of rows) {
      const p = r.l.paint; const where = `${pct(r.s.y, r.s.maxScroll)}% (y=${Math.round(r.s.y)})`;
      if (!p || p.share < limits.painted || (r.l.covered ?? 0) >= limits.covered) { prev = null; continue; }
      const why = [];
      // A sprite (a kite, a line, an object) paints a small part of its box; a backdrop (a photo,
      // a full scene) fills it and is meant to sit behind the text, so only sprites are held to text.
      const sprite = (p.fill ?? 0) < limits.spriteFill;
      // Only a layer that moves against the content can collide with it: one pinned to the screen
      // (fixed or sticky) or marked as a scroll scene. In-flow art was placed with its text on purpose.
      const moving = !!p.pinned || L.explicit;
      // Only paint drawn above the words covers them; a layer behind the text is a backdrop there.
      if (moving && sprite && p.above !== false && p.onTextPx >= limits.coverTextPx) why.push(`runs through text (${Math.round(p.onTextPx)}px² of it on the words)`);
      if (moving && sprite && p.straddle) why.push('hangs across the seam between two sections, caught between stages');
      // Cut and shrink only count while the layer's whole box is on screen; a box half scrolled in is just arriving.
      if (moving && sprite && r.l.whole && p.edge >= limits.edgeShare && p.share > limits.painted * 4) why.push(`is cut by the frame edge (${Math.round(p.edge * 100)}% of its paint in the outer band)`);
      if (moving && r.l.whole && median > 0 && p.share < median * limits.shrink) why.push(`collapses to a sliver (${(p.share * 100).toFixed(2)}% of the frame against a usual ${(median * 100).toFixed(2)}%)`);
      if (moving && prev && r.s.step < r.s.vh * 1.5) { const d = Math.hypot(p.centroid[0] - prev[0], p.centroid[1] - prev[1]) / Math.hypot(r.s.vw, r.s.vh); if (d > limits.jump) why.push(`jumps ${Math.round(d * 100)}% of the screen diagonal from the previous frame`); }
      if (r.l.opacity > 0.05 && r.l.opacity < 0.6) why.push(`hangs half-faded (opacity ${r.l.opacity}) after scrolling stopped`);
      prev = p.centroid;
      if (why.length) { off.add(r.s.i); add('layer-off', where, `${L.selector} ${why.join('; ')}`); }
    }
    const share = off.size / showing.length;
    L.showing = showing.length; L.off = off.size; L.inView = rows.length;
    if (off.size >= 2 && share > limits.offShare) add('half-working', 'whole range', `${L.selector} reads in ${showing.length - off.size} of the ${showing.length} frames where it shows and looks off in ${off.size} (${Math.round(share * 100)}%). Make it hold at every scroll position, cut it from the stretches where it can't, or pick a smaller idea done perfectly`);
  }
  return findings;
}

function sheetHtml(title, frames) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title><style>
body{margin:0;background:#EDEEF0;color:#1A1C21;font:13px/1.4 system-ui,sans-serif}main{padding:16px;display:grid;grid-template-columns:repeat(auto-fill,minmax(${frames[0]?.w > 600 ? 340 : 160}px,1fr));gap:12px}
h1{font-size:15px;margin:16px 16px 0}figure{margin:0}img{display:block;width:100%;height:auto;border:1px solid rgba(26,28,33,.12)}figcaption{padding:4px 0;font-variant-numeric:tabular-nums}.off figcaption{color:#B42318;font-weight:600}.off img{outline:3px solid #D92D20}
</style></head><body><h1>${title}</h1><main>${frames.map((f) => `<figure class="${f.off ? 'off' : ''}"><img src="${f.file}" alt="frame at ${f.pct}%"><figcaption>${f.pct}%${f.off ? ' · ' + f.off : ''}</figcaption></figure>`).join('')}</main></body></html>`;
}

// Round 10: on 3D pages (a WebGL canvas) every sample re-renders the scene several times (the frame, then each
// layer alone) and software GL in a sandbox makes that slow and flaky at 3 sizes × 16 samples. A WebGL page, or
// --fast, therefore runs 10 samples (8 with --fast) at desktop and phone; --full, --samples or --sizes keep the
// whole scrub. Pure, so tests can check it.
export const REDUCED = { gl: { samples: 10, sizes: ['desktop', 'phone'] }, fast: { samples: 8, sizes: ['desktop', 'phone'] } };
export function scrubPlan({ samples = 16, sizes = SIZES, gl = false, fast = false, auto = true } = {}) {
  const mode = fast ? 'fast' : (gl && auto ? 'gl' : null);
  if (!mode) return { samples, sizes, reduced: null };
  const r = REDUCED[mode]; const keep = sizes.filter((x) => r.sizes.includes(x.name));
  return { samples: Math.min(samples, r.samples), sizes: keep.length ? keep : sizes, reduced: `${mode === 'gl' ? 'WebGL page' : '--fast'}: ${Math.min(samples, r.samples)} samples at ${(keep.length ? keep : sizes).map((x) => x.name).join(' and ')} (--full for the whole scrub)` };
}
// Marks the page when any canvas gets a WebGL context (set before the page's own scripts run).
const GL_HOOK = `(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { if (/webgl/i.test(String(t))) window.__apolloGL = true; return g.call(this, t, ...a); }; if (window.OffscreenCanvas) { const o = OffscreenCanvas.prototype.getContext; OffscreenCanvas.prototype.getContext = function (t, ...a) { if (/webgl/i.test(String(t))) window.__apolloGL = true; return o.call(this, t, ...a); }; } })()`;

export async function scrubScroll(target, { outDir, samples = 16, sizes = SIZES, settleMs = 450, openMs = 1800, navTimeoutMs = 30000, limits = LIMITS, browser, fast = false, auto = true } = {}) {
  const url = toUrl(target);
  if (outDir) mkdirSync(outDir, { recursive: true });
  const own = !browser;
  const b = browser || await launch();
  const views = []; const findings = [];
  let plan = scrubPlan({ samples, sizes, fast, auto }); let gl = null;
  try {
    // The analysis page opens first: the page under test must stay the front tab, or its
    // requestAnimationFrame loops (the very animation being checked) stop running.
    const lab = await b.newPage();
    const page = await b.newPage();
    await page.send('Page.bringToFront').catch(() => {});
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: GL_HOOK }).catch(() => {});
    for (let si = 0; si < plan.sizes.length; si++) {
      const size = plan.sizes[si];
      await page.send('Emulation.setDeviceMetricsOverride', { width: size.width, height: size.height, deviceScaleFactor: 1, mobile: !!size.mobile });
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
      await page.goto(url, { timeoutMs: navTimeoutMs });
      await sleep(openMs);
      if (gl === null) {
        gl = !!(await page.eval('!!window.__apolloGL').catch(() => false));
        if (gl && !fast) { const next = scrubPlan({ samples, sizes, gl, auto }); if (next.reduced) { plan = next; if (!plan.sizes.includes(size)) { si = -1; gl = true; continue; } } }
      }
      const n0 = plan.samples;
      // Instant jumps: smooth scroll-behavior would leave every sample mid-flight.
      await page.eval(`(() => { const s = document.createElement('style'); s.textContent = 'html,body{scroll-behavior:auto !important}'; document.head.appendChild(s); return true; })()`);
      const layers = await page.eval(MARK);
      const maxScroll = await page.eval('Math.max(0, document.documentElement.scrollHeight - innerHeight)');
      const n = maxScroll > 0 ? Math.max(2, n0) : 1;
      const rows = []; const frames = [];
      let lastY = 0;
      for (let i = 0; i < n; i++) {
        const y = n === 1 ? 0 : Math.round((maxScroll * i) / (n - 1));
        await page.eval(`(() => { window.scrollTo({ top: ${y}, behavior: 'instant' }); dispatchEvent(new Event('scroll')); return true; })()`);
        await page.eval('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))');
        await sleep(settleMs);
        let probe = await page.eval(PROBE);
        // A reveal still on its way gets up to 2s more; one that is still invisible after that never fired.
        if (probe.hidden.length) { await sleep(limits.revealMs); probe = await page.eval(PROBE); }
        const a = await shot(page);
        const W = Math.min(480, size.width);
        const base = await lab.eval(ANALYSE(a, null, [], probe.vw, probe.vh, W));
        const row = { i, y: probe.y, step: probe.y - lastY, maxScroll, vw: probe.vw, vh: probe.vh, chars: probe.chars, hidden: probe.hidden, flat: base.flat, layers: {}, layersShowing: false };
        lastY = probe.y;
        for (const l of probe.layers) {
          if (!l.inView) { row.layers[l.index] = { inView: false }; continue; }
          const covered = await page.eval(COVER(l.index)).catch(() => 0);
          const iso = await isolate(page, l.index);
          const r = await lab.eval(ANALYSE(a, iso, probe.texts, probe.vw, probe.vh, W));
          const p = r.layer;
          if (p.share > 0) {
            // Text it touches: the area of the text boxes its paint lands in.
            p.onTextShare = p.textAreaPx ? p.onTextPx / Math.max(1, Math.min(p.textAreaPx, p.box[2] * p.box[3])) : 0;
            const above = p.hits.length ? await page.eval(ABOVE(l.index, p.hits)) : [];
            p.above = above.filter(Boolean).length >= Math.max(1, above.length / 2);
            const boxArea = (l.box[2] * l.box[3]) / (probe.vw * probe.vh);
            p.fill = boxArea > 0 ? Math.min(1, p.share / Math.min(1, boxArea)) : 1;
            p.pinned = layers[l.index]?.pinned || null;
          }
          delete p.hits;
          row.layers[l.index] = { inView: true, whole: l.whole, opacity: l.opacity, covered: +covered.toFixed(2), paint: p };
          if (p.share >= limits.painted && covered < limits.covered) row.layersShowing = true;
        }
        rows.push(row);
        if (outDir) { const file = `${size.name}-${String(i).padStart(2, '0')}.jpg`; writeFileSync(join(outDir, file), Buffer.from(a.split(',')[1], 'base64')); frames.push({ file, pct: maxScroll ? Math.round((probe.y / maxScroll) * 100) : 0, w: size.width, i }); }
        await frame();
      }
      const f = judgeSamples(rows, layers, { size: size.name, limits });
      findings.push(...f);
      if (outDir) {
        for (const fr of frames) { const hit = f.filter((x) => x.rule !== 'half-working' && x.at.startsWith(`${fr.pct}%`)); if (hit.length) fr.off = hit.map((x) => x.rule).join(', '); }
        writeFileSync(join(outDir, `sheet-${size.name}.html`), sheetHtml(`Scroll scrub · ${size.name} ${size.width}×${size.height} · ${target}`, frames));
      }
      views.push({ size: size.name, width: size.width, height: size.height, maxScroll, samples: rows.length, layers: layers.map((l) => ({ ...l })), frames: rows.map((r) => ({ y: r.y, flat: +r.flat.toFixed(2), chars: r.chars, hidden: r.hidden.length, layers: Object.fromEntries(Object.entries(r.layers).map(([k, v]) => [k, v.paint ? { share: +v.paint.share.toFixed(4), fill: v.paint.fill !== undefined ? +v.paint.fill.toFixed(3) : undefined, edge: +(v.paint.edge || 0).toFixed(2), onTextPx: Math.round(v.paint.onTextPx || 0), straddle: !!v.paint.straddle, seams: v.paint.seams, opacity: v.opacity, covered: v.covered } : { inView: v.inView }])) })) });
    }
    await lab.close(); await page.close();
  } finally { if (own) await b.close(); }
  return { target, views, findings, gl: !!gl, reduced: plan.reduced };
}

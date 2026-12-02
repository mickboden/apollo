// The finish pass as a hard check. Sloppiness is mostly many small inconsistencies: five corner
// radii, three shadows, section padding that changes every section, left edges a few pixels off
// each other, type sizes so close they read as mistakes, stretched or blurry images, and controls
// with no hover, focus or press state. Each is cheap to fix and expensive to ship.
//
// Thin strokes: in blind round 5 a star projector set its headline and logo in a high-contrast didone
// on a light ground; the rater: "the font doesn't really work in white mode, some strings are too
// thin". Hairlines under half a pixel render as grey fuzz. The check photographs one line of every
// face, weight and size at 4×, finds the ink against the ground, and measures each ink pixel's
// stroke (the shorter of its horizontal and vertical run). Weighted by length, the share of strokes
// under half a CSS pixel is the hairline share.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch, toUrl, sleep } from './cdp.mjs';

export const LIMITS = {
  radii: 3, // distinct corner radii (pills and circles aside); a system uses one or two, plus a pill
  shadows: 2, // distinct box shadows
  sectionRhythm: 3, // distinct section paddings (8px apart counts as different) across 4+ sections
  nearMiss: 4, // elements whose left edge sits 2–12px off a shared edge used by 4+ others
  closeSizes: 1, // pairs of type sizes closer than 8% (14 next to 15): read as mistakes, not steps
  closeRatio: 1.08,
  stretch: 0.03, // image drawn more than 3% off its own proportions
  upscale: 1.05, // raster drawn past its own pixels (5% slack): never show a photo past its native width (round 6: soft full-bleed heroes read as cheap)
  minStates: 1, // hover, focus-visible or active rules a page with controls needs at least
  hairline: 0.5, // CSS px: a stroke thinner than this renders as grey fuzz at 1×
  hairShare: 0.25, // share of a line's strokes (by length) under the hairline that fails it (headlines, running text: 20+ characters)
  hairShareShort: 0.33, // the same for short strings (a logo, a label): a small wordmark may be finer
  lightGround: 70, // L* of the ground at or above which a page reads as light
  lightWeight: 300, // weights at or below this…
  lightWeightSize: 16, // …under this size are too thin for running text on a light ground
  strokeGroups: 24, // face/weight/size groups photographed per width
};

// One line of each face, weight and size: the element showing the longest run of it.
const STROKE_GROUPS = (max) => String.raw`(() => {
  const vw = document.documentElement.clientWidth; const groups = new Map(); window.__apolloStroke = [];
  for (const el of document.body.querySelectorAll('*')) {
    if (['SCRIPT','STYLE','NOSCRIPT','TEMPLATE','TEXTAREA','INPUT'].includes(el.tagName) || el.closest('svg, [aria-hidden=true]')) continue;
    const nodes = [...el.childNodes].filter((n) => n.nodeType === 3 && /[A-Za-z\u00c0-\u024f]{2}/.test(n.textContent));
    if (!nodes.length) continue;
    const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) continue;
    const range = document.createRange(); range.selectNodeContents(nodes.sort((a, b) => b.textContent.length - a.textContent.length)[0]);
    const q = [...range.getClientRects()].filter((q) => q.width > 4 && q.height > 4).sort((a, b) => b.width - a.width)[0];
    if (!q || q.right < 0 || q.left > vw) continue;
    const size = +parseFloat(cs.fontSize).toFixed(1); const weight = +cs.fontWeight || 400;
    const key = [cs.fontFamily, weight, cs.fontStyle, size, cs.fontVariationSettings, cs.transform].join('|');
    if (!groups.has(key)) groups.set(key, { family: cs.fontFamily.split(',')[0].replace(/["']/g, '').trim(), weight, size, chars: 0, color: cs.color, sel: el.tagName.toLowerCase() + (el.id ? '#' + el.id : el.classList[0] ? '.' + el.classList[0] : ''), best: null });
    const g = groups.get(key); g.chars += nodes.reduce((a, n) => a + n.textContent.trim().length, 0);
    if (!g.best || q.width > g.best.w) g.best = { el, w: q.width, text: range.toString().trim().replace(/\s+/g, ' ').slice(0, 30) };
  }
  return [...groups.values()].sort((a, b) => b.chars - a.chars).slice(0, ${max}).map((g) => ({ ...g, best: undefined, i: window.__apolloStroke.push(g.best.el) - 1, text: g.best.text }));
})()`;
const STROKE_CLIP = (i) => String.raw`(() => { const el = window.__apolloStroke[${i}]; el.scrollIntoView({ block: 'center', behavior: 'instant' });
  const n = [...el.childNodes].filter((n) => n.nodeType === 3 && /[A-Za-z\u00c0-\u024f]{2}/.test(n.textContent)).sort((a, b) => b.textContent.length - a.textContent.length)[0];
  const range = document.createRange(); range.selectNodeContents(n);
  const r = [...range.getClientRects()].filter((q) => q.width > 4 && q.height > 4).sort((a, b) => b.width - a.width)[0]; if (!r) return null;
  const left = Math.max(0, r.left), top = Math.max(0, r.top);
  return { x: left + scrollX, y: top + scrollY, width: Math.min(r.right - left, 520), height: Math.min(r.bottom - top, 160) }; })()`;
// Ink against the ground (the clip's commonest colour), then each ink pixel's stroke.
const STROKE_READ = (b64, color, scale) => String.raw`new Promise((res) => { const img = new Image(); img.onload = () => {
  const w = img.width, h = img.height; const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, w, h).data;
  const counts = new Map(); for (let i = 0; i < w * h; i++) { const k = (d[i*4] >> 3) + ',' + (d[i*4+1] >> 3) + ',' + (d[i*4+2] >> 3); counts.set(k, (counts.get(k) || 0) + 1); }
  const g = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0].split(',').map((v) => v * 8 + 4);
  const tc = (${JSON.stringify(color)}.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
  const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; const Y = 0.2126 * f(g[0]) + 0.7152 * f(g[1]) + 0.0722 * f(g[2]);
  const L = Math.round(Y > 0.008856 ? 116 * Math.cbrt(Y) - 16 : 903.3 * Y);
  const dv = [tc[0] - g[0], tc[1] - g[1], tc[2] - g[2]]; const dd = dv[0] ** 2 + dv[1] ** 2 + dv[2] ** 2;
  if (dd < 900) return res({ L, skip: 'text and ground too close to read ink' });
  const ink = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) ink[i] = ((d[i*4] - g[0]) * dv[0] + (d[i*4+1] - g[1]) * dv[1] + (d[i*4+2] - g[2]) * dv[2]) / dd >= 0.5 ? 1 : 0;
  const hr = new Uint16Array(w * h), vr = new Uint16Array(w * h);
  for (let y = 0; y < h; y++) { let i = 0; while (i < w) { if (!ink[y*w+i]) { i++; continue; } let e = i; while (e < w && ink[y*w+e]) e++; for (let k = i; k < e; k++) hr[y*w+k] = e - i; i = e; } }
  for (let i = 0; i < w; i++) { let y = 0; while (y < h) { if (!ink[y*w+i]) { y++; continue; } let e = y; while (e < h && ink[e*w+i]) e++; for (let k = y; k < e; k++) vr[k*w+i] = e - y; y = e; } }
  let tot = 0, thin = 0, n = 0; const runs = [];
  for (let i = 0; i < w * h; i++) if (ink[i]) { const r = Math.min(hr[i], vr[i]); runs.push(r); n++; tot += 1 / r; if (r < ${scale} * HAIR) thin += 1 / r; }
  if (n < 40) return res({ L, skip: 'no ink' });
  runs.sort((a, b) => a - b);
  res({ L, hair: +(thin / tot).toFixed(2), stroke: +(runs[Math.floor(n / 2)] / ${scale}).toFixed(2) });
}; img.onerror = () => res({ skip: 'decode' }); img.src = 'data:image/png;base64,${b64}'; })`;

// Photograph one line per face, weight and size and read its strokes. Scrolls the page.
export async function measureStrokes(page, { limits = LIMITS, scale = 4 } = {}) {
  const groups = await page.eval(STROKE_GROUPS(limits.strokeGroups));
  const out = [];
  for (const g of groups) {
    const clip = await page.eval(STROKE_CLIP(g.i));
    if (!clip || clip.width < 4 || clip.height < 4) continue;
    await sleep(40);
    const { data } = await page.send('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale }, captureBeyondViewport: true });
    const r = await page.eval(STROKE_READ(data, g.color, scale).replace('HAIR', String(limits.hairline)));
    out.push({ family: g.family, weight: g.weight, size: g.size, chars: g.chars, sel: g.sel, text: g.text, ...r });
  }
  await page.eval('window.scrollTo(0, 0); delete window.__apolloStroke; true');
  return out;
}

// Thin strokes on a light ground: hairlines under half a pixel, or light weights at small sizes.
export function strokeFindings(strokes = [], limits = LIMITS) {
  const light = strokes.filter((s) => s.L >= limits.lightGround);
  const hair = light.filter((s) => s.hair >= (s.chars >= 20 ? limits.hairShare : limits.hairShareShort));
  const faint = light.filter((s) => s.weight <= limits.lightWeight && s.size < limits.lightWeightSize && s.chars >= 20 && !hair.includes(s));
  const all = [...hair, ...faint];
  if (!all.length) return null;
  const say = (s) => `${s.family} ${s.weight} at ${s.size}px (${s.sel} "${s.text.slice(0, 24)}"${hair.includes(s) ? `: ${Math.round(s.hair * 100)}% of its strokes under ${limits.hairline}px` : ': a light weight below ' + limits.lightWeightSize + 'px'})`;
  return `${all.length} line${all.length > 1 ? 's' : ''} too thin to hold up on the light ground: ${all.slice(0, 4).map(say).join('; ')}. Use the face's lower optical size or a sturdier cut, a heavier weight, or a larger size; on a light ground a didone's hairlines need about 48px+ and a text-optimised cut (finish.md)`;
}

const PROBE = String.raw`(() => {
  const vw = document.documentElement.clientWidth, vh = innerHeight, sy = scrollY;
  const all = [...document.body.querySelectorAll('*')].filter((el) => !['SCRIPT','STYLE','NOSCRIPT','TEMPLATE','BR'].includes(el.tagName) && !el.closest('svg *, [aria-hidden=true] *'));
  const vis = all.filter((el) => { const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.right > 0 && r.left < vw; });
  const alpha = (c) => { const m = c && c.match(/rgba?\(([^)]+)\)/); if (!m) return 0; const p = m[1].split(/[ ,/]+/).filter(Boolean); return p.length > 3 ? +p[3] : 1; };
  const sel = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : el.classList[0] ? '.' + el.classList[0] : '');
  const radii = {}; const shadows = {};
  for (const el of vis) {
    const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
    if (r.width < 24 || r.height < 16) continue;
    const painted = alpha(cs.backgroundColor) > 0.05 || cs.backgroundImage !== 'none' || parseFloat(cs.borderTopWidth) > 0 || el.matches('img, video, picture, canvas, iframe') || cs.boxShadow !== 'none';
    if (!painted) continue;
    const rad = Math.round(parseFloat(cs.borderTopLeftRadius) || 0);
    if (rad > 0 && rad < Math.min(r.width, r.height) / 2 - 1 && !cs.borderTopLeftRadius.includes('%')) (radii[rad] ||= []).push(sel(el));
    if (cs.boxShadow !== 'none' && !/^rgba\([^)]*,\s*0\)/.test(cs.boxShadow)) { const k = cs.boxShadow.replace(/\s+/g, ' '); (shadows[k] ||= []).push(sel(el)); }
  }
  // Sections: full-width blocks a screen apart, under body/main or one wrapper. Rhythm = space from the
  // section's top to its first piece of content.
  let root = document.querySelector('main') || document.body;
  while (root.children.length === 1 && root.firstElementChild.getBoundingClientRect().height > vh) root = root.firstElementChild;
  const sections = [...root.children].filter((el) => { const r = el.getBoundingClientRect(); return vis.includes(el) && r.width >= vw * 0.85 && r.height >= Math.min(260, vh * 0.3) && !['fixed','sticky'].includes(getComputedStyle(el).position); });
  const firstContent = (s) => { let best = Infinity; const top = s.getBoundingClientRect().top; for (const el of s.querySelectorAll('*')) { if (!vis.includes(el)) continue; const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()); if (!own && !el.matches('img, video, svg, canvas, picture, button, input')) continue; const t = el.getBoundingClientRect().top - top; if (t >= 0 && t < best) best = t; } return best === Infinity ? null : Math.round(best); };
  const rhythm = sections.map((s) => ({ sel: sel(s), pad: firstContent(s), bg: getComputedStyle(s).backgroundColor })).filter((x) => x.pad !== null);
  // Left edges of text blocks and media, page-wide.
  const blocks = [];
  for (const el of vis) {
    const cs = getComputedStyle(el); if (cs.display.startsWith('inline') && !el.matches('img, svg, canvas, video, button, input')) continue;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
    const media = el.matches('img, video, canvas, picture, svg') && !el.parentElement.closest('svg');
    if (!own && !media) continue;
    if (['fixed','absolute'].includes(cs.position)) continue;
    const r = el.getBoundingClientRect(); if (r.width < 40) continue;
    // A centred line starts wherever its text ends up; only left-aligned blocks share edges.
    if (own && (cs.textAlign === 'center' || cs.textAlign === 'right' || cs.textAlign === 'end')) continue;
    let x = r.left;
    if (own) { const range = document.createRange(); const t = [...el.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim()); range.selectNodeContents(t); const q = [...range.getClientRects()].filter((q) => q.width > 1); if (q.length) x = Math.min(...q.map((q) => q.left)); }
    blocks.push({ sel: sel(el), x: Math.round(x), y: Math.round(r.top + sy) });
  }
  // Type sizes carrying real text.
  const sizes = {};
  for (const el of vis) { const t = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(''); if (t.length < 2) continue; const s = +parseFloat(getComputedStyle(el).fontSize).toFixed(1); sizes[s] = (sizes[s] || 0) + t.length; }
  // Images: proportions and pixels.
  const images = [];
  for (const img of document.images) {
    if (!vis.includes(img) || !img.naturalWidth || /\.svg(\?|#|$)/i.test(img.currentSrc || img.src) || (img.currentSrc || img.src).startsWith('data:image/svg')) continue;
    const r = img.getBoundingClientRect(); if (r.width < 48 || r.height < 48) continue;
    const cs = getComputedStyle(img);
    const nr = img.naturalWidth / img.naturalHeight, rr = r.width / r.height;
    const fill = cs.objectFit === 'fill' || cs.objectFit === '';
    const scale = cs.objectFit === 'cover' ? Math.max(r.width / img.naturalWidth, r.height / img.naturalHeight) : cs.objectFit === 'contain' ? Math.min(r.width / img.naturalWidth, r.height / img.naturalHeight) : r.width / img.naturalWidth;
    images.push({ src: (img.currentSrc || img.src).split('/').pop().slice(0, 60), stretch: fill ? +Math.abs(rr / nr - 1).toFixed(3) : 0, scale: +(scale * devicePixelRatio).toFixed(2), w: Math.round(r.width) });
  }
  // States: interactive rules in the page's own CSS.
  let hover = 0, focus = 0, active = 0, transitions = 0;
  const walk = (rules) => { for (const r of rules) { if (r.cssRules && !r.selectorText) { walk(r.cssRules); continue; } const s = r.selectorText || ''; if (/:hover/.test(s)) hover++; if (/:focus/.test(s)) focus++; if (/:active/.test(s)) active++; if (r.style && r.style.transition && !/^(all )?0s/.test(r.style.transition)) transitions++; } };
  for (const sh of document.styleSheets) { try { walk(sh.cssRules); } catch {} }
  const controls = document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, [role=button]').length;
  return { vw, radii: Object.fromEntries(Object.entries(radii).map(([k, v]) => [k, { n: v.length, eg: v.slice(0, 3) }])), shadows: Object.entries(shadows).map(([k, v]) => ({ shadow: k.slice(0, 80), n: v.length, eg: v.slice(0, 2) })), rhythm, blocks, sizes, images, states: { hover, focus, active, transitions, controls } };
})()`;

// Elements whose left edge sits just off a shared edge: 2–12px from an edge that 4+ others use.
export function nearMisses(blocks, { major = 4 } = {}) {
  const count = {}; for (const b of blocks) count[b.x] = (count[b.x] || 0) + 1;
  const edges = Object.entries(count).filter(([, n]) => n >= major).map(([x]) => +x);
  const out = [];
  for (const b of blocks) {
    if (count[b.x] >= major) continue;
    const near = edges.find((e) => Math.abs(e - b.x) >= 2 && Math.abs(e - b.x) <= 12 && count[e] > count[b.x] * 2);
    if (near !== undefined) out.push({ ...b, edge: near });
  }
  return out;
}

// Distinct values after merging those within `tol` of each other.
export function clusters(values, tol = 8) {
  const v = [...values].sort((a, b) => a - b); const out = [];
  for (const x of v) if (!out.length || x - out[out.length - 1][0] > tol) out.push([x]); else out[out.length - 1].push(x);
  return out.map((c) => Math.round(c.reduce((a, b) => a + b, 0) / c.length));
}

export function judgeFinish(m, { width, limits = LIMITS } = {}) {
  const findings = [];
  const add = (rule, detail) => findings.push({ rule, width, detail });
  const radii = Object.entries(m.radii).filter(([, v]) => v.n >= 1).map(([k, v]) => ({ r: +k, ...v }));
  const radiusSet = clusters(radii.map((r) => r.r), 1);
  if (radiusSet.length > limits.radii) add('radius-mix', `${radiusSet.length} corner radii (${radii.map((r) => `${r.r}px ×${r.n}`).join(', ')}); pick one or two plus a pill and use them everywhere`);
  if (m.shadows.length > limits.shadows) add('shadow-mix', `${m.shadows.length} different shadows (${m.shadows.slice(0, 4).map((s) => `${s.eg[0]} ×${s.n}`).join(', ')}); one elevation style, or none`);
  // The opening and the closing section set their own depth, and full-bleed media starts at the top.
  const pads = m.rhythm.slice(1, -1).map((r) => r.pad).filter((p) => p >= 16);
  if (pads.length >= 4) { const c = clusters(pads, 8); if (c.length > limits.sectionRhythm) add('section-rhythm', `${pads.length} sections start their content at ${c.length} different depths (${pads.join('/')}px from the section top); set one or two section paddings and keep them`); }
  const miss = nearMisses(m.blocks);
  if (miss.length > limits.nearMiss) add('near-miss-edges', `${miss.length} blocks start a few pixels off a shared edge (${miss.slice(0, 4).map((b) => `${b.sel} at x=${b.x} vs ${b.edge}`).join(', ')}); align them to the edge or move them clearly off it`);
  const sizes = Object.entries(m.sizes).filter(([, n]) => n >= 20).map(([s]) => +s).sort((a, b) => a - b);
  const close = []; for (let i = 1; i < sizes.length; i++) if (sizes[i] / sizes[i - 1] < limits.closeRatio && sizes[i] - sizes[i - 1] >= 0.5) close.push(`${sizes[i - 1]}/${sizes[i]}`);
  if (close.length > limits.closeSizes) add('type-steps', `type sizes too close to read as steps: ${close.join(', ')}px; merge them or make the step clear (about 1.2× or more)`);
  const stretched = m.images.filter((i) => i.stretch > limits.stretch);
  if (stretched.length) add('image-stretched', `${stretched.map((i) => `${i.src} (${Math.round(i.stretch * 100)}% off)`).join(', ')}: drawn out of proportion; use object-fit: cover or the image's own ratio`);
  const soft = m.images.filter((i) => i.scale > limits.upscale && i.w >= 160);
  if (soft.length) add('image-upscaled', `${soft.map((i) => `${i.src} at ${i.scale}×`).join(', ')}: blown up past its pixels and soft at this size; use a larger source`);
  const st = m.states;
  if (st.controls >= 3 && st.hover + st.focus + st.active < limits.minStates) add('no-states', `${st.controls} links and controls but no hover, focus or press rules in the page's CSS: every control needs its states`);
  const thin = strokeFindings(m.strokes, limits);
  if (thin) add('thin-strokes', thin);
  return findings;
}

export async function measureFinish(target, { widths = [1440, 390], outDir, browser, settleMs = 1500, navTimeoutMs = 30000, limits = LIMITS } = {}) {
  const url = toUrl(target);
  if (outDir) mkdirSync(outDir, { recursive: true });
  const own = !browser;
  const b = browser || await launch();
  const views = []; const findings = [];
  try {
    const page = await b.newPage();
    for (const width of widths) {
      const phone = width < 600;
      await page.send('Emulation.setDeviceMetricsOverride', { width, height: phone ? 844 : 900, deviceScaleFactor: 1, mobile: phone });
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      await page.goto(url, { timeoutMs: navTimeoutMs });
      await sleep(settleMs);
      const m = await page.eval(PROBE);
      if (outDir) await page.screenshot(join(outDir, `finish-${width}.png`), { captureBeyondViewport: false });
      m.strokes = await measureStrokes(page, { limits });
      const f = judgeFinish(m, { width, limits });
      views.push({ width, radii: m.radii, shadows: m.shadows, rhythm: m.rhythm, nearMisses: nearMisses(m.blocks).slice(0, 12), sizes: m.sizes, images: m.images, states: m.states, strokes: m.strokes });
      findings.push(...f);
    }
    await page.close();
  } finally { if (own) await b.close(); }
  return { views, findings };
}

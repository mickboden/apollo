// Palette: where a page's colours come from, and whether they are the ones a model predicts from the
// brand noun. In blind round 6 "sloppy" and "typical sloppy colours" came up in five of seven notes,
// and a hand-bound notebook "looks like one prompt": the copper bike shop was white with an orange
// accent, the notebook cream with olive cloth, the laundry app one saturated blue on cool grey. The
// variety check looks across pages and cannot see it; this looks at one page against
//   1. a short list of AI-default palettes (an automatic fail, unless the brand's own colours are those),
//   2. a blind guess: a fresh critic reads only the brief and writes the palette it expects; a page
//      whose ground and accent both match the guess is predictable (`--guess`). In evals the
//      no-skills baseline built from the same prompt is the guess (`--guess-page`).
// `sample` turns a photograph of a material, a place or a reference into hex values, so the palette
// starts from something specific instead of from the category.
import { launch, toUrl, sleep, TargetError } from './cdp.mjs';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { wikimediaImageUrl, isWikimedia, fetchRetry, UA } from './assets.mjs';

// --- colour maths ----------------------------------------------------------------------------
export function hexToRgb(hex) {
  let h = String(hex).replace('#', '').trim();
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const rgbToHex = ([r, g, b]) => `#${[r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
export function rgbToLab([r, g, b]) {
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const R = lin(r), G = lin(g), B = lin(b);
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047), y = f(0.2126 * R + 0.7152 * G + 0.0722 * B), z = f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
  const L = 116 * y - 16, a = 500 * (x - y), bb = 200 * (y - z);
  return { L, a, b: bb, C: Math.hypot(a, bb), h: (Math.atan2(bb, a) * 180 / Math.PI + 360) % 360 };
}
export function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return { h: 0, s: 0, l };
  const d = mx - mn; const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = (mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
  return { h, s, l };
}
export const deltaE = (p, q) => { const A = rgbToLab(p), B = rgbToLab(q); return Math.hypot(A.L - B.L, A.a - B.a, A.b - B.b); };
const hueDist = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
const inHue = (h, [lo, hi]) => (lo <= hi ? h >= lo && h <= hi : h >= lo || h <= hi);

// --- AI-default palettes ---------------------------------------------------------------------
// Each is a ground and an accent a model reaches for from the category word. Grounds use CIE L* and
// chroma C*; accents use HSL hue (degrees), saturation and lightness (0–1). Kept short on purpose:
// only pairs seen again and again in AI output and named by the rater.
export const AI_DEFAULTS = [
  { id: 'cream-terracotta', name: 'cream or off-white with a terracotta, rust or clay accent', ground: { minL: 88, maxC: 16, warm: true }, accent: { hue: [4, 28], minS: 0.35, l: [0.28, 0.62] } },
  { id: 'cream-olive', name: 'cream or paper with olive, moss or sage', ground: { minL: 88, maxC: 16, warm: true }, accent: { hue: [55, 125], minS: 0.12, maxS: 0.62, l: [0.18, 0.55] } },
  { id: 'white-electric-blue', name: 'white or cool grey with one saturated blue', ground: { minL: 92, maxC: 8 }, accent: { hue: [208, 238], minS: 0.7, l: [0.4, 0.65] } },
  { id: 'white-orange', name: 'white with one orange accent', ground: { minL: 92, maxC: 8 }, accent: { hue: [12, 36], minS: 0.55, l: [0.35, 0.65] } },
  { id: 'dark-amber', name: 'near-black or night navy with an amber or sunset-orange accent', ground: { maxL: 22 }, accent: { hue: [20, 46], minS: 0.55, l: [0.4, 0.72] } },
  { id: 'dark-violet', name: 'near-black with an indigo-to-violet accent or gradient', ground: { maxL: 22 }, accent: { hue: [245, 290], minS: 0.5, l: [0.4, 0.75] } },
  { id: 'dark-acid', name: 'near-black with an acid lime or terminal green', ground: { maxL: 22 }, accent: { hue: [70, 145], minS: 0.7, l: [0.45, 0.75] } },
];

const groundFits = (lab, g) => (g.minL === undefined || lab.L >= g.minL) && (g.maxL === undefined || lab.L <= g.maxL) && (g.maxC === undefined || lab.C <= g.maxC) && (!g.warm || (lab.b >= 2 && lab.h >= 40 && lab.h <= 110));
const accentFits = (hsl, a) => inHue(hsl.h, a.hue) && hsl.s >= a.minS && (a.maxS === undefined || hsl.s <= a.maxS) && hsl.l >= a.l[0] && hsl.l <= a.l[1];

// Which defaults a ground and an accent (rgb triplets) fall into.
export function matchDefaults(ground, accent) {
  if (!ground || !accent) return [];
  const lab = rgbToLab(ground), hsl = rgbToHsl(accent);
  return AI_DEFAULTS.filter((d) => groundFits(lab, d.ground) && accentFits(hsl, d.accent)).map(({ id, name }) => ({ id, name }));
}

// Neutral vs accent among written hex values (the Direction's COLOUR line).
export const isNeutral = (rgb) => rgbToLab(rgb).C < 18;
export function hexesIn(text) { return [...String(text || '').matchAll(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi)].map((m) => m[0]); }
// `ground` (light | mid | dark, from the GROUND line) says which neutrals can be the ground: on a light
// page the near-black is ink, not a ground.
export function defaultsInHexes(hexes, { ground } = {}) {
  const rgbs = hexes.map(hexToRgb);
  const okL = (L) => (ground === 'light' ? L >= 85 : ground === 'dark' ? L <= 22 : ground === 'mid' ? false : L >= 85 || L <= 22);
  const grounds = rgbs.filter((c) => isNeutral(c) && okL(rgbToLab(c).L));
  const accents = rgbs.filter((c) => !isNeutral(c));
  const out = new Map();
  for (const g of grounds) for (const a of accents) for (const d of matchDefaults(g, a)) out.set(d.id, { ...d, ground: rgbToHex(g), accent: rgbToHex(a) });
  return [...out.values()];
}

// --- predictable: the page against a blind guess ---------------------------------------------
// The guess is a list of hex values (the critic writes the ground first). A page is predictable when
// its ground is close to a guessed neutral and its accent sits in the same hue as a guessed colour.
export const GUESS = { groundDE: 12, accentHue: 22, accentMinS: 0.2 };
export function compareGuess(page, guessHexes, limits = GUESS) {
  const guess = guessHexes.map(hexToRgb);
  if (!page.ground || !guess.length) return { ground: false, accent: false, predictable: false };
  const ground = guess.some((g) => deltaE(g, page.ground) <= limits.groundDE);
  let accent = false;
  if (page.accent) {
    const pa = rgbToHsl(page.accent);
    accent = guess.some((g) => { const h = rgbToHsl(g); return h.s >= limits.accentMinS && hueDist(h.h, pa.h) <= limits.accentHue && Math.abs(h.l - pa.l) <= 0.3; });
  } else accent = true; // no accent at all: the ground alone decides
  return { ground, accent, predictable: ground && accent };
}

// --- reading a page --------------------------------------------------------------------------
// The accent: saturated colours on the page, weighted by how much they show (fills by area, text by
// characters, SVG strokes by length), with controls counted three times.
const PROBE = String.raw`(() => {
  const parse = (c) => { const m = c && c.match(/rgba?\(([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+))?/); return m ? [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]] : null; };
  const vw = innerWidth, vh = innerHeight, maxY = vh * 3;
  const out = [];
  const visible = (el, r) => { const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.05 && r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < maxY; };
  for (const el of document.querySelectorAll('body *')) {
    if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'IMG', 'VIDEO', 'CANVAS', 'PICTURE', 'SOURCE'].includes(el.tagName)) continue;
    const r = el.getBoundingClientRect(); if (!visible(el, r)) continue;
    const cs = getComputedStyle(el);
    const ctl = el.matches('a, button, [role=button], input[type=submit], input[type=button]') ? 3 : 1;
    const area = Math.min(r.width, vw) * Math.min(r.height, vh);
    const bg = parse(cs.backgroundColor); if (bg && bg[3] >= 0.5) out.push({ c: bg.slice(0, 3), w: Math.sqrt(area) * ctl, k: 'fill' });
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).reduce((a, n) => a + n.textContent.trim().length, 0);
    if (own) { const c = parse(cs.color); if (c && c[3] >= 0.5) out.push({ c: c.slice(0, 3), w: Math.min(own, 120) * Math.max(1, parseFloat(cs.fontSize) / 16) * ctl * 1.5, k: 'text' }); }
    if (el instanceof SVGElement && !(el instanceof SVGSVGElement)) {
      const len = Math.max(r.width, r.height);
      const st = parse(cs.stroke); if (cs.stroke !== 'none' && st && st[3] >= 0.5 && parseFloat(cs.strokeWidth) > 0) out.push({ c: st.slice(0, 3), w: len * Math.min(4, parseFloat(cs.strokeWidth)) * 0.5, k: 'stroke' });
      const fl = parse(cs.fill); if (cs.fill !== 'none' && fl && fl[3] >= 0.5 && area > 64) out.push({ c: fl.slice(0, 3), w: Math.sqrt(area), k: 'svg' });
    }
  }
  return out;
})()`;

// Hide pictures so the ground is the page's own colour, not its photographs.
const HIDE_MEDIA = `(() => { const s = document.createElement('style'); s.id = '__apollo_hide'; s.textContent = 'img,video,canvas,picture,iframe{visibility:hidden!important}'; document.head.appendChild(s);
  for (const el of document.querySelectorAll('body *')) { const bg = getComputedStyle(el).backgroundImage; if (/url\\((?!["']?data:)/.test(bg)) el.style.setProperty('background-image', 'none', 'important'); } })()`;

const HIST = (b64) => String.raw`(async () => {
  const img = new Image(); img.src = 'data:image/png;base64,${b64}'; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data;
  const bins = new Map();
  for (let i = 0; i < d.length; i += 4) { const k = (d[i] >> 3) + ',' + (d[i + 1] >> 3) + ',' + (d[i + 2] >> 3); const b = bins.get(k) || [0, 0, 0, 0]; b[0] += d[i]; b[1] += d[i + 1]; b[2] += d[i + 2]; b[3]++; bins.set(k, b); }
  return { n: d.length / 4, bins: [...bins.values()].sort((a, b) => b[3] - a[3]).slice(0, 40).map((b) => [b[0] / b[3], b[1] / b[3], b[2] / b[3], b[3]]) };
})()`;

// The ground: the biggest pixel cluster (bins within ΔE 6 merged), pictures hidden.
export function groundFromBins(hists) {
  const all = []; let n = 0;
  hists.forEach((h, i) => { const k = i === 0 ? 2 : 1; n += h.n * k; for (const b of h.bins) all.push({ c: b.slice(0, 3), w: b[3] * k }); });
  const clusters = [];
  for (const b of all.sort((p, q) => q.w - p.w)) {
    const hit = clusters.find((c) => deltaE(c.c, b.c) <= 6);
    if (hit) { hit.c = hit.c.map((v, i) => (v * hit.w + b.c[i] * b.w) / (hit.w + b.w)); hit.w += b.w; } else clusters.push({ c: [...b.c], w: b.w });
  }
  clusters.sort((p, q) => q.w - p.w);
  return clusters.slice(0, 4).map((c) => ({ c: c.c.map(Math.round), share: +(c.w / n).toFixed(3) }));
}

const STATUS = new Set(['red', 'orange', 'yellow', 'green']);
const familyOf = (h) => (h >= 345 || h < 15 ? 'red' : h < 45 ? 'orange' : h < 70 ? 'yellow' : h < 170 ? 'green' : h < 200 ? 'teal' : h < 260 ? 'blue' : 'purple');

// The accent from the probe's weighted colours: saturated enough to be a colour, grouped by hue.
// On a data screen, three or more hue families with real weight are a status set, not an accent.
export function accentFrom(samples, { ground, data = false } = {}) {
  const fams = new Map(); let total = 0;
  for (const s of samples) {
    const hsl = rgbToHsl(s.c); const lab = rgbToLab(s.c);
    // A colour, not a tinted surface: dark navy panels and pale tints are grounds, not accents.
    if (hsl.s < 0.12 || lab.C < 20 || hsl.l < 0.2 || hsl.l > 0.9) continue;
    if (ground && deltaE(s.c, ground) < 10) continue;
    const f = familyOf(hsl.h); const g = fams.get(f) || { w: 0, colours: new Map() };
    const key = rgbToHex(s.c); g.colours.set(key, (g.colours.get(key) || 0) + s.w); g.w += s.w; fams.set(f, g); total += s.w;
  }
  // Each family is represented by its heaviest single colour (the button, not an average of tints).
  const ranked = [...fams.entries()].map(([f, g]) => { const top = [...g.colours.entries()].sort((a, b) => b[1] - a[1])[0][0]; return { family: f, w: g.w, share: total ? g.w / total : 0, c: hexToRgb(top) }; }).sort((a, b) => b.w - a.w);
  const statusSet = data && ranked.filter((r) => STATUS.has(r.family) && r.share >= 0.08).length >= 2;
  const pick = statusSet ? ranked.find((r) => !STATUS.has(r.family)) : ranked[0];
  return { accent: pick ? pick.c : null, family: pick?.family || null, statusSet, families: ranked.slice(0, 5).map((r) => ({ family: r.family, share: +r.share.toFixed(2), hex: rgbToHex(r.c) })) };
}

const DATA_TYPES = new Set(['dashboard', 'app', 'data', 'settings', 'ops', 'tool']);

export async function readPalette(target, { width = 1440, height = 900, screens = 3, browser, settleMs = 1200, navTimeoutMs = 30000, type } = {}) {
  const own = !browser; const b = browser || await launch();
  try {
    const page = await b.newPage(); let scratch = null;
    try {
      const phone = width < 600; const vh = phone ? 844 : height;
      await page.send('Emulation.setDeviceMetricsOverride', { width, height: vh, deviceScaleFactor: 1, mobile: phone });
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
      await page.goto(toUrl(target), { timeoutMs: navTimeoutMs, until: 'dom' });
      await sleep(settleMs);
      await page.eval(`(document.documentElement.style.scrollBehavior = 'auto', (document.getAnimations ? document.getAnimations() : []).forEach((a) => { try { if (a.effect && a.effect.getTiming().iterations !== Infinity) a.finish(); } catch {} }))`);
      const samples = await page.eval(PROBE);
      await page.eval(HIDE_MEDIA); await sleep(150);
      const total = await page.eval('document.documentElement.scrollHeight');
      const stops = Math.max(1, Math.min(screens, Math.ceil(total / vh)));
      const shots = [];
      for (let i = 0; i < stops; i++) {
        const { data } = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 70, clip: { x: 0, y: i * vh, width, height: vh, scale: 0.25 }, captureBeyondViewport: true });
        shots.push(data);
      }
      scratch = await b.newPage();
      const hists = []; for (const s of shots) hists.push(await scratch.eval(HIST(s)));
      const grounds = groundFromBins(hists);
      const ground = grounds[0]?.c || null;
      const acc = accentFrom(samples, { ground, data: DATA_TYPES.has(type) });
      return { target, width, ground, groundHex: ground && rgbToHex(ground), grounds: grounds.map((g) => ({ hex: rgbToHex(g.c), share: g.share })), accent: acc.accent, accentHex: acc.accent && rgbToHex(acc.accent), accentFamily: acc.family, statusSet: acc.statusSet, families: acc.families };
    } finally { await page.close().catch(() => {}); if (scratch) await scratch.close().catch(() => {}); }
  } finally { if (own) await b.close(); }
}

export function judgePalette(p, { guess = [], guessLabel = 'the blind guess', excuse = false } = {}) {
  const findings = [];
  const defaults = p.statusSet && !p.accent ? [] : matchDefaults(p.ground, p.accent);
  if (defaults.length && !excuse) findings.push({ rule: 'default-palette', detail: `ground ${p.groundHex} with accent ${p.accentHex} is an AI-default palette (${defaults.map((d) => d.name).join('; ')}). Build the palette from something specific: sample a photograph of the material, the place or a named reference (palette sample <image>) and write the source in the Direction's PALETTE-SOURCE line (style.md, "Palette from a source")` });
  if (guess.length) {
    const g = compareGuess(p, guess);
    if (g.predictable) findings.push({ rule: 'predictable-palette', detail: `the page's ground ${p.groundHex} and accent ${p.accentHex || 'none'} match ${guessLabel} (${guess.join(', ')}): anyone could have predicted it from the brief. Re-derive the palette from the source in PALETTE-SOURCE, not from the category` });
  }
  return findings;
}

// --- sampling a source image -----------------------------------------------------------------
const KMEANS = (b64, k) => String.raw`(async () => {
  const img = new Image(); img.src = 'data:image/png;base64,${b64}'; await img.decode();
  const W = Math.min(160, img.width), H = Math.round(img.height * W / img.width);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.drawImage(img, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data; const px = [];
  // Transparent pixels (a logo or an SVG's empty ground) are not part of the palette.
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] >= 128) px.push([d[i], d[i + 1], d[i + 2]]);
  if (!px.length) return [];
  let cent = []; for (let j = 0; j < ${k}; j++) cent.push(px[Math.floor((j + 0.5) * px.length / ${k})].slice());
  const lab = (p) => p; let asg = new Array(px.length).fill(0);
  for (let it = 0; it < 12; it++) {
    for (let i = 0; i < px.length; i++) { let best = 0, bd = Infinity; for (let j = 0; j < cent.length; j++) { const q = cent[j]; const dd = (px[i][0] - q[0]) ** 2 + (px[i][1] - q[1]) ** 2 + (px[i][2] - q[2]) ** 2; if (dd < bd) { bd = dd; best = j; } } asg[i] = best; }
    const sum = cent.map(() => [0, 0, 0, 0]); for (let i = 0; i < px.length; i++) { const s = sum[asg[i]]; s[0] += px[i][0]; s[1] += px[i][1]; s[2] += px[i][2]; s[3]++; }
    cent = sum.map((s, j) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : cent[j]));
  }
  const n = cent.map(() => 0); for (const a of asg) n[a]++;
  return cent.map((c, j) => ({ c: c.map(Math.round), share: n[j] / px.length })).sort((a, b) => b.share - a.share);
})()`;

// An image file or URL opens directly; a page URL is used as is (its first image is sampled).
// A Wikimedia link is rewritten to a width Commons serves (it answers 400 to others, e.g. 240px) and an SVG
// original to its PNG thumbnail (an SVG page has no <img> to sample).
export function imageUrl(source) {
  if (isWikimedia(source)) return wikimediaImageUrl(source);
  if (/^(https?|file|data):/i.test(source)) return source;
  const p = resolve(source);
  if (!existsSync(p)) throw new TargetError(`no such file: ${source}`);
  return /\.(png|jpe?g|webp|gif|avif)$/i.test(p) ? pathToFileURL(p).href : toUrl(source);
}

// Wikimedia files are fetched here (our user agent, backoff on 429) and handed to Chrome as a data: URL:
// upload.wikimedia.org throttles headless Chrome harder than a polite client. Falls back to the URL itself.
export async function wikimediaDataUrl(url, { fetchFn = fetch, maxBytes = 1.5e6 } = {}) {
  try {
    const r = await fetchRetry(fetchFn, url, { headers: { 'user-agent': UA } });
    const type = r.headers.get('content-type') || '';
    if (!r.ok || !/^image\//.test(type)) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    return buf.length <= maxBytes ? `data:${type.split(';')[0]};base64,${buf.toString('base64')}` : null;
  } catch { return null; }
}

export async function samplePalette(source, { k = 6, browser, fetchFn = fetch } = {}) {
  const own = !browser; const b = browser || await launch();
  try {
    const page = await b.newPage();
    try {
      await page.send('Emulation.setDeviceMetricsOverride', { width: 800, height: 800, deviceScaleFactor: 1, mobile: false });
      const url = imageUrl(source);
      await page.goto((isWikimedia(url) && await wikimediaDataUrl(url, { fetchFn })) || url, { until: 'load' });
      const ok = await page.eval(`(async () => { const i = document.images[0]; if (!i) return false; if (!i.complete) await new Promise((r) => { i.onload = i.onerror = r; }); document.body.style.margin = '0'; document.body.style.background = 'none'; i.removeAttribute('class'); i.style.cssText = 'display:block;position:static;margin:0;max-width:800px;max-height:800px;cursor:default'; return i.naturalWidth > 0; })()`);
      if (!ok) throw new TargetError(`could not load the image ${source}`);
      const box = await page.eval(`(() => { const r = document.images[0].getBoundingClientRect(); return { x: 0, y: 0, width: Math.max(1, Math.round(r.width)), height: Math.max(1, Math.round(r.height)) }; })()`);
      await page.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
      const { data } = await page.send('Page.captureScreenshot', { format: 'png', clip: { ...box, scale: 1 } });
      const blank = await b.newPage();
      try {
        const out = await blank.eval(KMEANS(data, k));
        // Merge near-duplicate clusters (edge and compression noise), then drop slivers under 2%.
        const merged = [];
        for (const o of out) { const m = merged.find((q) => deltaE(q.c, o.c) < 8); if (m) m.share += o.share; else merged.push({ ...o }); }
        return merged.filter((o) => o.share >= 0.02).map((o) => { const lab = rgbToLab(o.c); return { hex: rgbToHex(o.c), share: +o.share.toFixed(3), role: lab.C < 18 ? (lab.L > 70 ? 'light neutral' : lab.L < 30 ? 'dark neutral' : 'mid neutral') : 'colour' }; });
      } finally { await blank.close().catch(() => {}); }
    } finally { await page.close().catch(() => {}); }
  } finally { if (own) await b.close(); }
}

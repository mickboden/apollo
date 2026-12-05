// Measure how much a page asks of the eye: what's in the first screen, how many type sizes,
// whether colour carries signal on data screens, whether anything moves on its own, and
// whether body text is set to a readable measure and leading. The numbers back the quiet pass.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch, toUrl, sleep } from './cdp.mjs';

// Budgets per artifact type. fold = visible items in the first screen (text blocks, images,
// controls) at desktop / phone; sizes = distinct font sizes on the page; still = a working or
// all-day screen where nothing may move without input; signal = a data screen where colour
// must carry status and priority.
export const LIMITS = {
  landing: { fold: [22, 14], page: 120, sizes: 7 },
  product: { fold: [24, 16], page: 120, sizes: 7 },
  portfolio: { fold: [20, 14], page: 110, sizes: 7 },
  editorial: { fold: [18, 12], page: 260, sizes: 6 },
  poster: { fold: [26, 18], page: 60, sizes: 7 },
  opening: { fold: [16, 12], page: 40, sizes: 6 },
  pricing: { fold: [40, 22], page: 120, sizes: 6 },
  email: { fold: [16, 12], page: 60, sizes: 6 },
  deck: { fold: [14, 14], page: null, sizes: 5 },
  dataviz: { fold: [45, 25], page: 160, sizes: 6, still: true, signal: true },
  dashboard: { fold: [48, 22], page: 90, sizes: 6, still: true, signal: true, utility: true },
  settings: { fold: [45, 24], page: 100, sizes: 5, still: true, utility: true },
  app: { fold: [30, 18], page: 45, sizes: 6, still: true, utility: true },
};
// A picture on a utility phone screen that takes this share of the screen and this many times the
// area of the other pictures near it is drawn hero-size among peers.
export const OVERSIZE = { share: 0.15, peers: 6 };
// Data and utility screens: helper sentences (9+ words at 16px or less) where a label would do. In blind
// round 5 the rater on a well-rated air-quality dashboard: "still some stuff too verbose". Three or more
// is a note; five in the first screen, or eight on the page, fails.
export const VERBOSE = { note: 3, fold: 5, page: 8 };
const ALIASES = { 'app-home': 'dashboard', 'dense-dashboard': 'dashboard', 'mobile': 'app', 'mobile-screen': 'app', 'phone': 'app', 'event': 'poster', 'blog': 'editorial', 'onboarding': 'settings', 'site': 'landing', 'home': 'landing',
  // the skeleton-first page kinds (timebudget.mjs PAGE_KINDS): a brand landing or a long read gets its kind's budget
  'brand': 'landing', 'brand-landing': 'landing', 'product-landing': 'landing', 'landing-page': 'landing', 'launch': 'landing', 'marketing': 'landing',
  'story': 'editorial', 'scroll-story': 'editorial', 'longread': 'editorial', 'long-read': 'editorial', 'magazine': 'editorial', 'journal': 'editorial' };
export const resolveType = (t) => (t && (LIMITS[t] ? t : ALIASES[t])) || null;

export const HUE_FAMILIES = [['red', 345, 15], ['orange', 15, 45], ['yellow', 45, 70], ['green', 70, 170], ['teal', 170, 200], ['blue', 200, 260], ['purple', 260, 345]];
export function hueFamily(h) {
  for (const [name, a, b] of HUE_FAMILIES) if (a > b ? (h >= a || h < b) : (h >= a && h < b)) return name;
  return null;
}

const PROBE = String.raw`(() => {
  const vw = document.documentElement.clientWidth, vh = innerHeight;
  const visible = (el) => { const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const ownText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
  const all = [...document.body.querySelectorAll('*')].filter((el) => !['SCRIPT','STYLE','NOSCRIPT','TEMPLATE','HEAD'].includes(el.tagName) && !el.closest('svg:not(:root) *, [aria-hidden=true]'));
  const vis = all.filter(visible);
  const inFold = (r) => r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw;
  const isControl = (el) => el.matches('a[href], button, input:not([type=hidden]), select, textarea, [role=button], [role=tab], [role=link]');
  const isMedia = (el) => el.matches('img, svg, canvas, video, picture, [role=img]') && !el.parentElement.closest('svg');
  // A text block is the nearest element that owns text; nested inline runs count once with their block.
  const textEls = vis.filter((el) => ownText(el));
  const blockOf = (el) => { let x = el; while (x.parentElement && x.parentElement !== document.body && getComputedStyle(x).display.startsWith('inline') && !isControl(x)) x = x.parentElement; return x; };
  const items = new Set();
  for (const el of textEls) { const b = blockOf(el); const c = b.closest('a[href], button, [role=button], [role=tab], [role=link]'); items.add(c || b); }
  const textItems = [...items];
  for (const el of vis) { if ((isMedia(el) || isControl(el)) && !textItems.some((f) => f.contains(el) || el.contains(f))) { const r = el.getBoundingClientRect(); if (r.width >= 16 && r.height >= 16) items.add(el); } }
  const fold = [...items].filter((el) => inFold(el.getBoundingClientRect()));
  // Type sizes: distinct rounded sizes carrying real text (at least 2 characters), page-wide, and per scale:
  // the page's own ('') and each composed pattern's (text inside a [data-pattern] root), so an approved
  // pattern's ladder can be counted as one scale.
  const sizes = new Map(), scales = {};
  for (const el of textEls) { const t = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(''); if (t.length < 2) continue; const s = Math.round(parseFloat(getComputedStyle(el).fontSize)); sizes.set(s, (sizes.get(s) || 0) + t.length);
    const pr = el.closest('[data-pattern]'); const k = pr ? pr.getAttribute('data-pattern') || 'pattern' : ''; (scales[k] = scales[k] || {})[s] = 1; }
  for (const k in scales) scales[k] = Object.keys(scales[k]).map(Number).sort((a, b) => b - a);
  const families = new Set(textEls.map((el) => getComputedStyle(el).fontFamily.split(',')[0].trim().replace(/["']/g, '').toLowerCase()));
  // Colours actually painted: text, fills, borders and SVG paint, as HSL, counted per element.
  const parse = (c) => { const m = c && c.match(/rgba?\(([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+))?/); if (!m) return null; if (m[4] !== undefined && +m[4] < 0.35) return null; let [r, g, b] = [+m[1] / 255, +m[2] / 255, +m[3] / 255]; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return { h: 0, s: 0, l: l * 100 }; const d = mx - mn; const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return { h: h * 60, s: s * 100, l: l * 100 }; };
  const paints = [];
  for (const el of vis) {
    const cs = getComputedStyle(el);
    if (ownText(el)) paints.push(parse(cs.color));
    paints.push(parse(cs.backgroundColor));
    if (parseFloat(cs.borderTopWidth) + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderBottomWidth) > 0) paints.push(parse(cs.borderTopColor), parse(cs.borderLeftColor), parse(cs.borderBottomColor));
  }
  for (const el of document.querySelectorAll('svg *')) { if (!visible(el)) continue; const cs = getComputedStyle(el); if (cs.fill !== 'none') paints.push(parse(cs.fill)); if (cs.stroke !== 'none') paints.push(parse(cs.stroke)); }
  const chroma = paints.filter((p) => p && p.s >= 35 && p.l >= 20 && p.l <= 82).map((p) => Math.round(p.h));
  // Body text: measure (characters per line) and leading for paragraphs of 3+ lines.
  const prose = [];
  for (const el of vis.filter((el) => el.matches('p, li, dd, blockquote, figcaption'))) {
    const cs = getComputedStyle(el); const fs = parseFloat(cs.fontSize); if (fs > 22) continue;
    const text = el.textContent.trim().replace(/\s+/g, ' '); if (text.length < 120) continue;
    const range = document.createRange(); range.selectNodeContents(el);
    const lines = new Set([...range.getClientRects()].filter((r) => r.width > 2).map((r) => Math.round(r.top))).size;
    if (lines < 3) continue;
    const lh = cs.lineHeight === 'normal' ? fs * 1.2 : parseFloat(cs.lineHeight);
    prose.push({ sel: el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/)[0] : ''), cpl: Math.round(text.length / lines), leading: +(lh / fs).toFixed(2), fs });
  }
  const anims = document.getAnimations ? document.getAnimations().filter((a) => a.playState === 'running' && a.effect && a.effect.getTiming && a.effect.getTiming().iterations === Infinity).map((a) => ({ name: a.animationName || a.id || 'animation', target: a.effect.target ? (a.effect.target.id ? '#' + a.effect.target.id : a.effect.target.tagName.toLowerCase() + (a.effect.target.classList[0] ? '.' + a.effect.target.classList[0] : '')) : '?' })) : [];
  // Pictures in the first two screens and their drawn size: on a utility screen, size follows importance.
  const media = vis.filter((el) => (el.matches('img, picture, video, canvas') || (getComputedStyle(el).backgroundImage.includes('url(') && !el.matches('body, html'))) && !el.parentElement.closest('picture')).map((el) => { const r = el.getBoundingClientRect(); return { sel: el.tagName.toLowerCase() + (el.id ? '#' + el.id : el.classList[0] ? '.' + el.classList[0] : ''), area: Math.round(r.width * r.height), top: Math.round(r.top) }; }).filter((x) => x.area >= 24 * 24 && x.top < vh * 2 && x.area < vw * vh * 0.9);
  // Helper sentences: small text blocks that explain in a full sentence (9+ words at 16px or less),
  // outside headings and controls. On data and utility screens labels do that job in two or three words.
  const helpers = textItems.filter((el) => !el.closest('h1, h2, h3, a[href], button, label, [role=button], th, figcaption, blockquote, article p') && parseFloat(getComputedStyle(el).fontSize) <= 16).map((el) => ({ el, text: (el.innerText || el.textContent).trim().replace(/\s+/g, ' ') })).filter((x) => (x.text.match(/[A-Za-z\u00c0-\u024f0-9'’-]+/g) || []).length >= 9).map((x) => ({ sel: x.el.tagName.toLowerCase() + (x.el.classList[0] ? '.' + x.el.classList[0] : ''), words: x.text.split(' ').length, text: x.text.slice(0, 70), fold: inFold(x.el.getBoundingClientRect()) }));
  return { vw, vh, media, helpers, textItems: textItems.length, fold: fold.length, pageItems: items.size, screens: +(document.documentElement.scrollHeight / vh).toFixed(1), sizes: [...sizes.entries()].sort((a, b) => b[0] - a[0]), scales, families: [...families], chroma, prose, anims };
})()`;

// Positions of visible elements, sampled twice with no input: anything that moved on its own is ambient motion.
// An opening marked data-motion="opening" plays once per session (motion-standard.md) and is not ambient.
const SAMPLE = String.raw`(() => { const out = {}; let i = 0; for (const el of document.body.querySelectorAll('*')) { if (i > 3000) break; const r = el.getBoundingClientRect(); if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) continue; if (el.closest('[data-motion=opening]')) continue; const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || +cs.opacity === 0) continue; out[i++] = [el.tagName + (el.id ? '#' + el.id : el.classList[0] ? '.' + el.classList[0] : ''), Math.round(r.left), Math.round(r.top), cs.transform]; } return out; })()`;

// The type budget counts a composed pattern's ladder as one scale: the page's own sizes (text outside any
// [data-pattern] root) each count, and each pattern whose ladder adds sizes the page does not already use
// counts once. A pattern's ladder is a designed scale, so a page that composes two approved patterns is not
// failed for carrying their steps; a pattern's own ladder still has to fit the budget. Without scales
// (old measurements) every distinct size counts.
export function typeBudget(m) {
  const scales = m.scales;
  if (!scales || !Object.keys(scales).some((k) => k)) return { count: m.sizes.length, page: m.sizes.map((s) => s[0]), patterns: [] };
  const page = scales[''] || [];
  const patterns = Object.entries(scales).filter(([k]) => k).map(([name, sizes]) => ({ name, sizes, adds: sizes.some((x) => !page.includes(x)) }));
  return { count: page.length + patterns.filter((p) => p.adds).length, page, patterns };
}

export function judge(m, { type, width, phone }) {
  const t = resolveType(type);
  const lim = t ? LIMITS[t] : null;
  const findings = [];
  const add = (rule, detail) => findings.push({ rule, width, detail });
  if (lim) {
    const cap = phone ? lim.fold[1] : lim.fold[0];
    if (m.fold > cap) add('fold-overload', `${m.fold} items in the first screen at ${width}px; the ${t} budget is ${cap}. Cut, merge or move things behind a click`);
    if (lim.page && m.pageItems > lim.page) add('page-overload', `${m.pageItems} items on the whole page at ${width}px (${m.screens} screens); the ${t} budget is ${lim.page}. Cut sections, not just spacing`);
  }
  // Size follows importance: on a utility screen one item drawn hero-size among peers it is listed with
  // (a drill card ten times its neighbours) says it matters most when it doesn't.
  if (lim?.utility && phone && m.media?.length >= 3) {
    const sorted = [...m.media].sort((a, b) => b.area - a.area);
    const [big, ...rest] = sorted; const med = rest[Math.floor(rest.length / 2)].area;
    const share = big.area / (m.vw * m.vh);
    if (share >= OVERSIZE.share && big.area >= med * OVERSIZE.peers) add('oversized-media', `${big.sel} takes ${Math.round(share * 100)}% of the phone screen, ${Math.round(big.area / med)}× the other pictures near it; on this ${t} screen size follows importance in the task: draw it at the size of its peers, or give the space to the one thing the user came to do`);
  }
  const sizeCap = lim ? lim.sizes : 7;
  const tb = typeBudget(m);
  if (tb.count > sizeCap) add('type-sizes', `${tb.count} font sizes${tb.patterns.length ? ` counting each pattern's ladder as one scale (page ${tb.page.join('/')}px; ${tb.patterns.map((p) => `${p.name} ${p.sizes.join('/')}px`).join('; ')})` : ` (${m.sizes.map((s) => s[0]).join('/')}px)`}; the budget is ${sizeCap}. Collapse to a scale`);
  for (const p of tb.patterns) if (p.sizes.length > sizeCap) add('type-sizes', `pattern ${p.name} uses ${p.sizes.length} font sizes (${p.sizes.join('/')}px) on its own; the budget is ${sizeCap}. Snap its --p-* sizes to a scale`);
  if (m.families.length > 3) add('type-families', `${m.families.length} typefaces (${m.families.join(', ')}); use at most 3`);
  const fams = new Set(m.chroma.map(hueFamily).filter(Boolean));
  const counts = {};
  for (const h of m.chroma) { const f = hueFamily(h); if (f) counts[f] = (counts[f] || 0) + 1; }
  const signal = Object.entries(counts).filter(([, c]) => c >= 2).map(([f]) => f);
  if (lim?.signal && signal.length < 3) add('monochrome-data', `colour families painted: ${signal.join(', ') || 'none'}; a data screen needs colour as signal: a status set (for example red, amber, green) distinct from the brand accent, so the important rows stand out`);
  if (m.moved.length || m.anims.length) {
    const what = [...m.anims.map((a) => `${a.target} (${a.name}, infinite)`), ...m.moved.slice(0, 4).map((x) => `${x} (moves on its own)`)].join(', ');
    if (lim?.still) add('ambient-motion', `motion with no input on a ${t} screen: ${what}. Dense and all-day screens stay still; move only on a state change`);
    else add('ambient-motion-note', `motion with no input: ${what}. Fine only if it's the piece's one signature move`);
  }
  if ((lim?.utility || lim?.signal) && m.helpers?.length) {
    const inFold = m.helpers.filter((h) => h.fold).length;
    const eg = m.helpers.slice(0, 3).map((h) => `${h.sel} "${h.text.slice(0, 48)}…" (${h.words} words)`).join('; ');
    const fix = 'say it as a label of two or three words, move the explanation behind a tooltip or the empty state, or cut it';
    if (inFold >= VERBOSE.fold || m.helpers.length >= VERBOSE.page) add('verbose-copy', `${m.helpers.length} helper sentences on this ${t} screen (${inFold} in the first screen): ${eg}. On data screens labels carry the meaning; ${fix}`);
    else if (m.helpers.length >= VERBOSE.note) add('verbose-copy-note', `${m.helpers.length} helper sentences (${eg}); on a ${t} screen check each one: ${fix}`);
  }
  for (const p of m.prose) {
    if (p.cpl > 90) add('measure-long', `${p.sel}: about ${p.cpl} characters per line; keep body text to 45–75`);
    if (p.leading < 1.3) add('leading-tight', `${p.sel}: line height ${p.leading} at ${p.fs}px; body text needs about 1.4–1.6`);
  }
  return { findings, colourFamilies: [...fams], signalFamilies: signal };
}

export async function measureDensity(target, { type, widths = [1440, 390], height = 900, outDir, browser, settleMs = 1200, sampleMs = 1500, navTimeoutMs = 30000 } = {}) {
  const url = toUrl(target);
  if (outDir) mkdirSync(outDir, { recursive: true });
  const own = !browser;
  const b = browser || await launch();
  const views = []; const findings = [];
  try {
    const page = await b.newPage();
    for (const width of widths) {
      const phone = width < 600;
      await page.send('Emulation.setDeviceMetricsOverride', { width, height: phone ? 844 : height, deviceScaleFactor: 1, mobile: phone });
      await page.goto(url, { timeoutMs: navTimeoutMs });
      await sleep(settleMs);
      const m = await page.eval(PROBE);
      const a = await page.eval(SAMPLE);
      await sleep(sampleMs);
      const c = await page.eval(SAMPLE);
      const moved = [...new Set(Object.keys(a).filter((k) => c[k] && a[k][0] === c[k][0] && (Math.abs(a[k][1] - c[k][1]) > 2 || Math.abs(a[k][2] - c[k][2]) > 2 || a[k][3] !== c[k][3])).map((k) => a[k][0]))];
      const meas = { ...m, moved };
      const j = judge(meas, { type, width, phone });
      if (outDir) await page.screenshot(join(outDir, `fold-${width}.png`), { captureBeyondViewport: false });
      views.push({ width, fold: m.fold, pageItems: m.pageItems, screens: m.screens, sizes: m.sizes, scales: m.scales, families: m.families, colourFamilies: j.colourFamilies, signalFamilies: j.signalFamilies, ambient: { animations: m.anims, moved }, prose: m.prose, helpers: m.helpers });
      findings.push(...j.findings);
    }
    await page.close();
  } finally { if (own) await b.close(); }
  // One finding per rule per width is enough; prose findings stay per element.
  return { type: resolveType(type), views, findings };
}

// Read a rendered page's style the way a person would describe it: light, mid or dark ground;
// the headline treatment (one tone, or the two-tone line where part is set in ink and the rest
// greyed out); the display and text faces. Used three ways: `style` on one build (does it match
// the direction it declared?), `variety` across a round (did every brief get the same look?),
// and the eval ledger. Pixel lightness comes from screenshots decoded in a blank tab, so the
// ground is what a person sees, including images and canvases.
import { launch, toUrl, sleep } from './cdp.mjs';
import { hueFamily } from './density.mjs';
import { hexesIn, defaultsInHexes } from './palette.mjs';

// CIE L* from 0–255 sRGB.
export function lightness(r, g, b) {
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const y = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
}

// L* below DARK reads as a dark ground, above LIGHT as a light one; between is a mid tone
// (a saturated blue field, a mid grey, a strong colour).
export const DARK = 30;
export const LIGHT = 70;

// A page's ground from per-screen pixel shares. The first screen counts double: it is what
// a person remembers. Majority wins; no majority is a mid page.
export function classifyGround(samples) {
  let w = 0; let dark = 0; let light = 0; let mean = 0;
  samples.forEach((s, i) => { const k = i === 0 ? 2 : 1; w += k; dark += s.dark * k; light += s.light * k; mean += s.mean * k; });
  if (!w) return { ground: 'unknown', firstScreen: 'unknown', dark: 0, light: 0, meanL: 0 };
  dark /= w; light /= w; mean /= w;
  const pick = (d, l) => (d >= 0.55 ? 'dark' : l >= 0.55 ? 'light' : 'mid');
  return { ground: pick(dark, light), firstScreen: pick(samples[0].dark, samples[0].light), dark: +dark.toFixed(2), light: +light.toFixed(2), meanL: Math.round(mean) };
}

const GENERIC = new Set(['system-ui', '-apple-system', 'blinkmacsystemfont', 'sans-serif', 'serif', 'monospace', 'ui-sans-serif', 'ui-serif', 'ui-monospace', 'segoe ui', 'helvetica', 'helvetica neue', 'arial', 'roboto', 'times new roman', 'georgia']);
export const isGenericFace = (f) => !f || GENERIC.has(String(f).toLowerCase());

// A run is neutral (ink or grey) below this spread between its RGB channels; a warm or cool grey
// stays neutral, an accent colour does not.
export const NEUTRAL = 45;

// Headline treatment from the text runs of one heading. Each run: { chars, size, weight, L, chroma, alpha }.
// two-tone: runs of the same size whose neutral colours differ clearly in lightness (ink, then
// greyed out). accent: a coloured run inside a neutral line. weight-split: same colour, very
// different weights. single: one treatment.
export function headlineTreatment(runs) {
  const real = runs.filter((r) => r.chars >= 3);
  if (real.length < 2) return 'single';
  const base = real.reduce((a, b) => (b.chars > a.chars ? b : a));
  const sameSize = real.filter((r) => Math.abs(r.size - base.size) / base.size <= 0.15);
  if (sameSize.length < 2) return 'single';
  const neutral = sameSize.filter((r) => r.chroma < NEUTRAL);
  const Ls = neutral.map((r) => r.L);
  const As = neutral.map((r) => r.alpha ?? 1);
  // Greyed out shows as a lightness step on a plain ground, or as an opacity step over a photo.
  if (neutral.length >= 2 && (Math.max(...Ls) - Math.min(...Ls) >= 16 || Math.max(...As) - Math.min(...As) >= 0.2)) return 'two-tone';
  if (sameSize.some((r) => r.chroma >= NEUTRAL) && sameSize.some((r) => r.chroma < NEUTRAL)) return 'accent';
  const ws = sameSize.map((r) => r.weight);
  if (Math.max(...ws) - Math.min(...ws) >= 300) return 'weight-split';
  return 'single';
}

// In-page probe: headings and faces. Runs are composited over the heading's own ground so that
// opacity and rgba greys count the way they look.
const PROBE = String.raw`(() => {
  const parse = (c) => { const m = c && c.match(/rgba?\(([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+))?/); return m ? [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]] : null; };
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const Lstar = ([r, g, b]) => { const y = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y; };
  const groundOf = (el) => { for (let x = el; x; x = x.parentElement) { const c = parse(getComputedStyle(x).backgroundColor); if (c && c[3] > 0.5) return c; } return [255, 255, 255, 1]; };
  const visible = (el) => { const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const face = (el) => getComputedStyle(el).fontFamily.split(',')[0].trim().replace(/["']/g, '').toLowerCase();
  const textNodes = (root) => { const out = []; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) if (n.textContent.trim()) out.push(n); return out; };
  const all = [...document.body.querySelectorAll('*')].filter((el) => !['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE'].includes(el.tagName) && !el.closest('svg, [aria-hidden=true], template'));
  // Text by size and face, page-wide.
  const sized = []; const bodyFaces = new Map();
  for (const n of textNodes(document.body)) {
    const el = n.parentElement; if (!el || el.closest('script, style, noscript, template, svg') || !visible(el)) continue;
    const cs = getComputedStyle(el); const s = parseFloat(cs.fontSize); const t = n.textContent.trim().length;
    sized.push({ el, s, t });
    if (s <= 20 && t >= 2) bodyFaces.set(face(el), (bodyFaces.get(face(el)) || 0) + t);
  }
  const biggest = sized.filter((x) => x.t >= 3).sort((a, b) => b.s - a.s)[0];
  // Candidate headlines: h1–h3 at 24px+, or any block whose own text is 32px+.
  const heads = new Set();
  for (const el of all) { if (!visible(el)) continue; const s = parseFloat(getComputedStyle(el).fontSize); if ((/^H[1-3]$/.test(el.tagName) && s >= 24) || (s >= 32 && [...el.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()) && !getComputedStyle(el).display.startsWith('inline'))) heads.add(el); }
  const tops = [...heads].filter((h) => ![...heads].some((o) => o !== h && o.contains(h)));
  const headlines = [];
  for (const h of tops) {
    const ground = groundOf(h); const runs = [];
    for (const n of textNodes(h)) {
      const el = n.parentElement; if (!visible(el)) continue;
      const cs = getComputedStyle(el); const c = parse(cs.color) || [0, 0, 0, 1];
      let a = c[3]; for (let x = el; x && x !== h; x = x.parentElement) a *= +getComputedStyle(x).opacity;
      const mix = [0, 1, 2].map((i) => c[i] * a + ground[i] * (1 - a));
      const mx = Math.max(...mix), mn = Math.min(...mix);
      runs.push({ chars: n.textContent.trim().length, size: parseFloat(cs.fontSize), weight: +cs.fontWeight || 400, L: Math.round(Lstar(mix)), chroma: Math.round(mx - mn), alpha: +a.toFixed(2) });
    }
    const text = h.textContent.trim().replace(/\s+/g, ' ');
    if (text.length < 6) continue;
    const r = h.getBoundingClientRect();
    const top = Math.round(r.top + scrollY);
    headlines.push({ tag: h.tagName.toLowerCase(), text: text.slice(0, 90), size: Math.round(parseFloat(getComputedStyle(h).fontSize)), top, lead: h.tagName === 'H1' || top < innerHeight, runs });
  }
  // The page's lead lines first (the h1 and anything in the first screen), then by size.
  headlines.sort((a, b) => (b.lead - a.lead) || b.size - a.size || a.top - b.top);
  const body = [...bodyFaces.entries()].sort((a, b) => b[1] - a[1])[0];
  // Accent: saturated fills and text, counted per element (buttons and links count double).
  const hues = [];
  for (const el of all) {
    if (!visible(el)) continue; const cs = getComputedStyle(el); const k = el.matches('a, button, [role=button]') ? 2 : 1;
    for (const c of [parse(cs.backgroundColor), [...el.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim()) ? parse(cs.color) : null]) {
      if (!c || c[3] < 0.5) continue; const [r, g, b] = c.map((v, i) => (i < 3 ? v / 255 : v)); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) continue;
      const d = mx - mn; const sat = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); if (sat < 0.45 || l < 0.25 || l > 0.8) continue;
      const h = (mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
      for (let i = 0; i < k; i++) hues.push(Math.round(h));
    }
  }
  const bigCs = biggest ? getComputedStyle(biggest.el) : null;
  return {
    display: biggest ? face(biggest.el) : null,
    displayCase: biggest && (bigCs.textTransform === 'uppercase' || (biggest.el.textContent.trim().length > 3 && biggest.el.textContent === biggest.el.textContent.toUpperCase() && /[A-Z]/.test(biggest.el.textContent))) ? 'caps' : 'mixed',
    displayWeight: bigCs ? +bigCs.fontWeight : null,
    body: body ? body[0] : null,
    hues,
    headlines: headlines.slice(0, 12),
  };
})()`;

// Decode a screenshot in a blank tab and count dark, light and mean lightness.
const PIXELS = (b64) => String.raw`(async () => {
  const img = new Image(); img.src = 'data:image/jpeg;base64,${b64}'; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data;
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  let dark = 0, light = 0, sum = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) { const y = 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]); const L = y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y; if (L < ${DARK}) dark++; else if (L > ${LIGHT}) light++; sum += L; n++; }
  return { dark: dark / n, light: light / n, mean: sum / n };
})()`;

export function summarise(probe, samples) {
  const g = classifyGround(samples);
  const treated = probe.headlines.map((h) => ({ ...h, treatment: headlineTreatment(h.runs) }));
  const lead = treated.filter((h) => h.lead).slice(0, 3);
  if (!lead.length) lead.push(...treated.slice(0, 1));
  const twoTone = treated.filter((h) => h.treatment === 'two-tone');
  const fam = {}; for (const h of probe.hues || []) { const f = hueFamily(h); if (f) fam[f] = (fam[f] || 0) + 1; }
  const accent = Object.entries(fam).sort((a, b) => b[1] - a[1])[0]?.[0] || 'none';
  return {
    ...g,
    headline: lead.some((h) => h.treatment === 'two-tone') ? 'two-tone' : (lead[0]?.treatment || 'none'),
    twoToneCount: twoTone.length,
    twoToneExamples: twoTone.slice(0, 3).map((h) => h.text),
    display: probe.display,
    displayCase: probe.displayCase,
    displayWeight: probe.displayWeight,
    body: probe.body,
    pairing: `${probe.display || '?'} / ${probe.body || '?'}`,
    accent,
    headlines: treated.map(({ runs, ...h }) => h),
  };
}

// Render one page at a width, scroll it once so reveals fire, settle every animation, then read.
export async function readStyle(target, { width = 1440, height = 900, browser, screens = 4, settleMs = 900, navTimeoutMs = 30000 } = {}) {
  const url = toUrl(target);
  const own = !browser;
  const b = browser || await launch();
  try {
    const page = await b.newPage();
    let scratch = null;
    try {
      const phone = width < 600;
      await page.send('Emulation.setDeviceMetricsOverride', { width, height: phone ? 844 : height, deviceScaleFactor: 1, mobile: phone });
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
      await page.goto(url, { timeoutMs: navTimeoutMs, until: 'dom' });
      await sleep(settleMs);
      const vh = phone ? 844 : height;
      const total = await page.eval(`(document.documentElement.style.scrollBehavior = 'auto', document.body && (document.body.style.scrollBehavior = 'auto'), document.documentElement.scrollHeight)`);
      const stops = Math.max(1, Math.min(screens, Math.ceil(total / vh)));
      const shots = [];
      for (let i = 0; i < stops; i++) {
        await page.eval(`window.scrollTo({ top: ${i * vh}, behavior: 'instant' })`);
        await sleep(i === 0 ? 50 : 350);
        await page.eval(`(document.getAnimations ? document.getAnimations() : []).forEach((a) => { try { if (a.effect && a.effect.getTiming().iterations !== Infinity) a.finish(); } catch {} })`);
        const { data } = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 60, clip: { x: 0, y: i * vh, width, height: vh, scale: 0.25 }, captureBeyondViewport: true });
        shots.push(data);
      }
      await page.eval(`window.scrollTo({ top: 0, behavior: 'instant' })`);
      await sleep(300);
      await page.eval(`(document.getAnimations ? document.getAnimations() : []).forEach((a) => { try { if (a.effect && a.effect.getTiming().iterations !== Infinity) a.finish(); } catch {} })`);
      const probe = await page.eval(PROBE);
      // Decode in a fresh tab only now: a background tab may never paint, so the page under test
      // stays in front while it is captured.
      scratch = await b.newPage();
      const samples = [];
      for (const data of shots) samples.push(await scratch.eval(PIXELS(data)));
      return { target, width, ...summarise(probe, samples) };
    } finally { await page.close().catch(() => {}); if (scratch) await scratch.close().catch(() => {}); }
  } finally { if (own) await b.close(); }
}

// --- Direction: the style a build promised -------------------------------------------------
// The Direction block in .design/project.md (style.md): the brief read, then the picks, then
// one line on why they fit this prompt.
export const BRIEF_KEYS = ['AUDIENCE', 'SUBJECT', 'MOOD', 'MEDIUM', 'ASSETS'];
export const PICK_KEYS = ['GROUND', 'COLOUR', 'TYPE', 'DENSITY', 'IMAGERY', 'MOTION', 'TOOLS'];
export const GROUNDS = ['light', 'mid', 'dark'];
const STOP = new Set('a an and are as at be but by for from has have in into is it its of on or our so than that the their them then this to was we with you your very more most less one two not no none just also it\'s page site brief prompt fits fit because why style feel look'.split(' '));
const GENERIC_WHY = /\b(modern|clean|sleek|premium|elegant|minimal(ist)?|professional|stylish|bold|fresh|timeless|contemporary|high[- ]end|polished|on[- ]trend)\b/gi;

export function parseDirection(md) {
  const sec = md.match(/^##\s+Direction\s*$([\s\S]*?)(?=^##\s|(?![\s\S]))/m);
  if (!sec) return null;
  const fields = {};
  for (const m of sec[1].matchAll(/^\s*[-*]?\s*\**([A-Z][A-Z -]+?)\**\s*:\s*(.*)$/gm)) fields[m[1].trim().replace(/\s+/g, '-')] = m[2].trim();
  return fields;
}

const words = (s) => (String(s || '').toLowerCase().match(/[a-z\u00c0-\u024f][a-z\u00c0-\u024f'-]{2,}/g) || []).filter((w) => !STOP.has(w));
const stem = (w) => w.replace(/(ing|ers|er|ies|es|s|ed|ly)$/, '');

// Is the direction decided, and does it say why it fits this prompt? Returns findings
// ({ rule, detail }); an empty list passes. `brief` (the person's words) widens the overlap check.
// Training-data default faces (screens playbook, new-work.md): picking one for a Persuade or Experience
// surface means the search stopped early. A brand that already uses one keeps it; Operate and Read
// surfaces may use workhorse faces. Inter only counts as display type.
export const OVERUSED_FACES = ['Fraunces', 'Playfair Display', 'Cormorant', 'Lora', 'Crimson', 'Newsreader', 'Syne', 'Space Grotesk', 'Space Mono', 'IBM Plex', 'Inter', 'DM Sans', 'DM Serif', 'Outfit', 'Plus Jakarta Sans', 'Instrument Sans'];
const faceRe = (f) => new RegExp(`\\b${f.replace(/ /g, '[ +]?')}\\b`, 'i');
// An exception is written next to the face: the brand already uses it, or the surface is a working tool.
const FACE_EXCUSE = /\b(brand|brand's|existing|already uses|house face|logo|wordmark|operate|working tool|read surface|workhorse|system stack)\b/i;
export function overusedFaces(type) {
  const t = String(type || '');
  return OVERUSED_FACES.filter((f) => f === 'Inter' ? /\binter\b(?! ?tight)[^.;]{0,40}\bdisplay\b|\bdisplay\b[^.;]{0,40}\binter\b(?! ?tight)/i.test(t) : faceRe(f).test(t));
}
export const isOverusedFace = (face) => !!face && OVERUSED_FACES.some((f) => faceRe(f).test(String(face)) && String(face).toLowerCase().startsWith(f.toLowerCase().split(' ')[0]));

// Tone: a mood that mixes a serious register with a light-hearted one needs a lead and accents, each
// with where it shows. In blind round 5 a grooming site's Refine was "sloppy, major style issues": it
// wanted "a mix of serious, playful/cute, easy to navigate" and got the registers fighting everywhere.
export const TONE_SERIOUS = ['serious', 'professional', 'trustworthy', 'trusted', 'credible', 'calm', 'steady', 'firm', 'plain', 'dependable', 'reliable', 'sober', 'precise', 'clinical', 'authoritative', 'formal', 'expert', 'competent', 'careful', 'reassuring', 'safe', 'refined', 'elegant', 'luxurious', 'technical', 'clear', 'organised', 'organized', 'easy'];
export const TONE_LIGHT = ['playful', 'cute', 'fun', 'friendly', 'whimsical', 'cheeky', 'quirky', 'silly', 'cheerful', 'joyful', 'celebratory', 'childlike', 'naive', 'bubbly', 'goofy', 'lively', 'irreverent', 'homemade', 'handmade', 'cosy', 'cozy', 'charming', 'warm', 'witty', 'sweet', 'adorable', 'jolly'];
// Hand-made imagery needs a tone spec as concrete as a type spec. In round 5 the painted fair poster
// had the right idea and "some fonts look a little sloppy": the rater wants Apollo "to work really
// detailed and close to the given tone".
export const HANDMADE = /\b(hand[- ]made|handmade|made by hand|hand[- ]bound|hand[- ]stitched|letterpress|painted|paint|painterly|drawn|hand[- ]drawn|illustrat\w*|naive|wonky|gouache|crayon\w*|hand[- ]lettered|lettering|collage\w*|cut[- ]paper|papercut|watercolou?r\w*|risograph|riso|linocut|woodcut|sketch\w*|scribbl\w*|doodle\w*)\b/gi;
export const TONE_SPEC_KEYS = ['STROKE', 'TEXTURE', 'WONK', 'TYPE-FIT', 'PALETTE', 'DO', 'DONT'];
const NEGATED = /\b(no|not|never|without|avoid|nothing)\b[^,;.]*$/i;
const moodWords = (t) => (String(t || '').toLowerCase().replace(/\b(not|never|without|no)\b[^,;.]*/g, ' ').match(/[a-z]+/g) || []);
// Round 6: the hand-bound notebook set its display line in IM Fell English, the stock "old book" face,
// and the rater said it looked like one prompt. On hand-made work the display line is hand-lettered
// (drawn, then traced to SVG) or a face with a maker's irregularity, never a period revival by reflex.
export const STOCK_PERIOD_FACES = ['IM Fell', 'Old Standard TT', 'Sorts Mill Goudy', 'Cinzel', 'UnifrakturMaguntia', 'Pirata One', 'Libre Baskerville', 'EB Garamond', 'Cormorant Garamond', 'Playfair Display', 'Special Elite', 'Caveat', 'Homemade Apple', 'Shadows Into Light', 'Patrick Hand', 'Indie Flower', 'Amatic SC'];
export const stockPeriodFaces = (text) => STOCK_PERIOD_FACES.filter((f) => new RegExp(`\\b${f.replace(/ /g, '\\s+')}`, 'i').test(String(text || '')));
const LETTERED = /\b(hand[- ]letter\w*|lettered|drawn letter\w*|custom letter\w*|traced|brush[- ]letter\w*)\b/i;

export function handmadeCues(fields) {
  const out = new Set();
  for (const k of ['IMAGERY', 'TOOLS', 'MOOD']) { const t = String(fields?.[k] || ''); for (const m of t.matchAll(HANDMADE)) if (!NEGATED.test(t.slice(Math.max(0, m.index - 60), m.index))) out.add(m[0].toLowerCase()); }
  return [...out];
}
export function checkTone(fields) {
  const out = [];
  const add = (rule, detail) => out.push({ rule, detail });
  const mw = moodWords(fields?.MOOD);
  const serious = [...new Set(mw.filter((w) => TONE_SERIOUS.includes(w)))], light = [...new Set(mw.filter((w) => TONE_LIGHT.includes(w)))];
  if (serious.length && light.length) {
    const tone = String(fields.TONE || '');
    const where = (word) => new RegExp(`\\b${word}s?\\b[^;]*?(—|–|:|\\bin\\b|\\bon\\b|\\bfor\\b|\\bwhere\\b)\\s*\\S+\\s+\\S+`, 'i').test(tone);
    if (!tone) add('direction-tone-balance', `MOOD mixes a serious register (${serious.join(', ')}) with a light-hearted one (${light.join(', ')}) but there is no TONE line; say which leads and which are accents, each with where it shows ("TONE: lead serious — navigation, booking, prices, body type; accents playful — the dog drawings, the empty states, one hover") (style.md, "Tone")`);
    else if (!where('lead') || !where('accent')) add('direction-tone-balance', `TONE has to name a lead and accents, each with where it shows ("lead serious — navigation, booking, prices; accents playful — the drawings, empty states"); now: "${tone.slice(0, 80)}"`);
  }
  const cues = handmadeCues(fields);
  if (cues.length) {
    const words6 = (k) => String(fields[k] || '').split(/\s+/).filter(Boolean).length >= 6;
    const weak = [];
    for (const k of TONE_SPEC_KEYS) {
      const v = String(fields[k] || '');
      if (!v || /^(tbd|todo|\?|-|…|\.\.\.)$/i.test(v)) { weak.push(`${k} missing`); continue; }
      if (k === 'STROKE' && !/\d\s*(px|pt)\b/i.test(v)) weak.push('STROKE names no width in px');
      if (k === 'WONK' && !/\d/.test(v)) weak.push('WONK names no number (degrees, px or %)');
      if (k === 'PALETTE' && (v.match(/#[0-9a-f]{3,8}\b/gi) || []).length < 2) weak.push('PALETTE lists fewer than two hex values');
      if (['TEXTURE', 'TYPE-FIT', 'DO', 'DONT'].includes(k) && !words6(k)) weak.push(`${k} is under six words`);
    }
    const stock = stockPeriodFaces(fields.TYPE);
    if (stock.length && !LETTERED.test(`${fields.TYPE} ${fields['TYPE-FIT'] || ''}`) && !FACE_EXCUSE.test(`${fields.TYPE} ${fields.ASSETS || ''}`)) add('direction-stock-period-face', `hand-made work set in ${stock.join(', ')}: a stock "old book" or "handwriting" font is the first guess, not a maker's hand. Hand-letter the display line (drawn, scanned or traced to SVG) or pick a face with real irregularity from the subject's world, and say why in TYPE-FIT (handmade.md, "Hand lettering")`);
    if (weak.length) add('direction-tone-spec', `the direction calls for hand-made work (${cues.join(', ')}) but the tone spec is thin: ${weak.join('; ')}. Write STROKE (tool and width in px), TEXTURE (paper, grain, where it shows), WONK (how far off-true, in degrees or px, and where it stops), TYPE-FIT (which face and why it belongs with the drawing), PALETTE (the pigments as hex), DO and DONT (concrete, checkable) (style.md, "Tone spec")`);
  }
  return out;
}

export function checkDirection(fields, { brief = '' } = {}) {
  const out = [];
  const add = (rule, detail) => out.push({ rule, detail });
  if (!fields) { add('direction-missing', 'no "## Direction" section in the project layer; write the brief read, the style picks and the why line (style.md) before building'); return out; }
  for (const k of [...BRIEF_KEYS, ...PICK_KEYS, 'WHY']) if (!fields[k] || /^(tbd|todo|\?|-|…|\.\.\.)$/i.test(fields[k])) add('direction-field', `${k} is missing or empty; decide it from the brief (style.md, "Read the brief")`);
  const g = (fields.GROUND || '').toLowerCase().match(/^\s*(light|mid|dark)\b/);
  if (fields.GROUND && !g) add('direction-ground', `GROUND must start with light, mid or dark ("${fields.GROUND.slice(0, 40)}")`);
  if (fields.GROUND && g && !/(because|for|so|since|—|–|-|:|;|,)\s*\S/.test(fields.GROUND.slice(g[0].length))) add('direction-ground', 'GROUND names a value but no reason; add why this ground suits this brief');
  const why = fields.WHY || '';
  if (why) {
    const n = why.split(/\s+/).filter(Boolean).length;
    if (n < 8) add('direction-why', `the WHY line is ${n} words; one full sentence that ties the picks to this prompt`);
    if (n > 60) add('direction-why', `the WHY line is ${n} words; keep it to one sentence`);
    const cue = new Set([...BRIEF_KEYS.flatMap((k) => words(fields[k])), ...words(brief)].map(stem));
    const hits = [...new Set(words(why).map(stem))].filter((w) => cue.has(w));
    if (cue.size && !hits.length) add('direction-why', 'the WHY line names nothing from the brief (audience, subject, mood words, medium or assets); say why this fits *this* prompt, not why it is good');
    const generic = why.match(GENERIC_WHY) || [];
    if (generic.length && hits.length < 2) add('direction-why', `the WHY line leans on generic praise (${[...new Set(generic.map((x) => x.toLowerCase()))].join(', ')}); replace it with the brief's own cues`);
  }
  const faces = overusedFaces(fields.TYPE);
  if (faces.length && !FACE_EXCUSE.test(`${fields.TYPE} ${fields.ASSETS || ''}`)) add('direction-overused-face', `TYPE picks ${faces.join(', ')}, a training-data default (new-work.md); choose a face from the subject's world, or say that the brand already uses it`);
  // Toolbox treatments have to be earned by the brief: dark and the two-tone line most of all.
  const tools = (fields.TOOLS || '').toLowerCase();
  const earned = (re) => { const m = tools.match(re); if (!m) return true; const after = tools.slice(m.index, m.index + 160); return /(earned|because|for|since|—|–|:)\s*\S/.test(after.slice(m[0].length)); };
  if (!earned(/two[- ]tone/)) add('direction-tool', 'TOOLS lists the two-tone headline without what in the brief earns it ("two-tone headline — earned: …")');
  if (g && g[1] === 'dark') {
    const cue = new Set([...BRIEF_KEYS.flatMap((k) => words(fields[k])), ...words(brief)].map(stem));
    const reason = words(fields.GROUND.slice(g[0].length)).map(stem);
    if (cue.size && !reason.some((w) => cue.has(w))) add('direction-ground', 'GROUND is dark but its reason names nothing from the brief; dark has to be earned by the subject, the medium or the scene (style.md, "Toolbox")');
  }
  out.push(...checkPaletteSource(fields));
  out.push(...checkMotionDirection(fields, { brief }));
  out.push(...checkTone(fields));
  return out;
}

// --- Story motion (motion-standard.md, "Signature motion" and "Scene transitions") -------------
// Round 6, r6-01: a "cinematic" night-train brief got the calm dial, no signature animation and hard
// cuts between its scenes; it was the round's only loss. A brief or Direction that asks for a film,
// a journey or a scroll story needs the showcase dial, one SIGNATURE-MOTION tied to the concept and
// a TRANSITIONS line saying how each scene hands over to the next.
export const STORY_WORDS = /\b(cinematic|journey|scroll[- ]?(story|stories|driven|telling)|scrollytelling|filmic|film[- ]like|immersive|chapters?|scenes?)\b/i;
const MOTION_TERM = /\b(train|car|boat|ship|plane|line|path|route|map|object|product|book|page|ink|stroke|camera|light|sun|moon|sky|horizon|wheel|logo|mark|letter|word|type|hand|thread|needle|card|device|record|wave|sound|particle|model|bike|cabin|window)\b/i;
const GENERIC_TRANSITION = /^\s*(fade|fades|fade[- ]ins?|fade[- ]ups?|reveal|reveals|slide[- ]ups?|smooth|subtle|on scroll|scroll reveals?)([\s,]+(fade|fades|fade[- ]ins?|fade[- ]ups?|reveal|reveals|slide[- ]ups?|smooth|subtle|on|scroll|and|in|up|with|the|sections?))*\s*\.?\s*$/i;
export function checkMotionDirection(fields, { brief = '', dial } = {}) {
  const out = [];
  if (!fields) return out;
  const asked = STORY_WORDS.test(`${brief} ${fields.MOOD || ''} ${fields.MEDIUM || ''}`) && /\b(cinematic|journey|scroll|filmic|immersive|film)\b/i.test(`${brief} ${fields.MOOD || ''} ${fields.MEDIUM || ''} ${fields.MOTION || ''}`);
  const story = asked || /\b(cinematic|journey|scroll[- ]?(story|driven|telling)|scrollytelling|filmic|showcase)\b/i.test(fields.MOTION || '');
  if (asked && fields.MOTION && /^\s*(still|calm|quiet|subtle|exact)\b/i.test(fields.MOTION)) out.push({ rule: 'direction-motion-dial', detail: `the brief asks for a film, a journey or a scroll story, but MOTION reads "${fields.MOTION.slice(0, 40)}"; story motion is the showcase dial (dials.md: cinematic, journey and scroll story mean showcase)` });
  if (asked && dial && dial !== 'showcase') out.push({ rule: 'direction-motion-dial', detail: `the brief asks for a film, a journey or a scroll story, but the project's motion dial is ${dial}; set motion: showcase (cinematic, journey and scroll story mean showcase)` });
  if (!story) return out;
  const sig = (fields['SIGNATURE-MOTION'] || '').trim();
  if (!sig) out.push({ rule: 'direction-signature-motion', detail: 'a scroll story or showcase page needs a SIGNATURE-MOTION line: the one animation tied to the concept that carries through the story (the train crossing the map as you scroll, the notebook opening page by page), what moves, over which scenes. A clock in the header or a one-shot opening is not it (motion-standard.md, "Signature motion")' });
  else if (sig.split(/\s+/).length < 8 || !MOTION_TERM.test(sig) && !(fields.SUBJECT || '').split(/\W+/).filter((w) => w.length > 3).some((w) => sig.toLowerCase().includes(w.toLowerCase()))) out.push({ rule: 'direction-signature-motion', detail: `SIGNATURE-MOTION ("${sig.slice(0, 60)}") does not name a thing from the subject that moves and where; write what moves, how, and across which scenes` });
  const tr = (fields.TRANSITIONS || '').trim();
  if (!tr) out.push({ rule: 'direction-transitions', detail: 'a scroll story or showcase page needs a TRANSITIONS line: how each scene hands over to the next (a match cut, a mask wipe on a shape from the scene, a pinned cross-fade, a scroll-linked colour morph, an object crossing the seam). Hard cuts between scenes failed round 6 (motion-standard.md, "Scene transitions")' });
  else if (GENERIC_TRANSITION.test(tr) || tr.split(/\s+/).length < 6) out.push({ rule: 'direction-transitions', detail: `TRANSITIONS ("${tr.slice(0, 60)}") is a stock reveal, not a designed hand-over; name the device per scene change (match cut, mask, pinned cross-fade, colour morph, an object crossing the seam)` });
  return out;
}

// --- Palette from a source (style.md) ----------------------------------------------------------
// Round 6: five of seven rater notes said "sloppy" or "typical colours"; the palettes were the ones a
// model predicts from the category word. PALETTE-SOURCE names where the colours were taken from: a
// photograph of the material or place (sampled with `palette sample`), a named reference (a painter, a
// film, a poster, a livery), or the brand's own colours. A mood ("warm and earthy") is not a source.
const SOURCE_CUE = /\b(photo(graph)?s?|shot|sampled?|swatch(es)?|scan(ned)?|material|cloth|linen|leather|paper|board|wood|oak|stone|brick|tile|enamel|paint(ed|ing)?|gouache|ink|print(ed)?|poster|film|still|frame|map|chart|label|packaging|sign(age)?|shopfront|livery|uniform|logo|brand(ed)?|pantone|ral|ncs|reference|archive|museum|catalogue|tram|train|station|sky|sea|field|night|dawn|dusk|harbour|street|interior|kitchen|workshop|studio|garden|plant|landscape|object|product|machine|tyre|tire|chain|copper|brass|steel|rust|concrete|lamp|neon)\b/i;
const SOURCE_GENERIC = /^(none|n\/a|tbd|todo|-|…|\.\.\.)$|^\s*(warm|cool|earthy|natural|muted|neutral|modern|clean|calm|bold|vibrant|friendly|trustworthy|premium|soft|fresh|brand[- ]appropriate|on[- ]brand|the category|industry)\b[^.]{0,40}$/i;
export function checkPaletteSource(fields) {
  const out = [];
  if (!fields) return out;
  const src = (fields['PALETTE-SOURCE'] || '').trim();
  const brandGiven = /\b(brand|logo|existing|given)\b[^.;]{0,60}\b(colou?rs?|palette|hex|tokens?)\b|\b(colou?rs?|palette|tokens?)\b[^.;]{0,40}\b(brand|logo|given)\b/i.test(`${fields.ASSETS || ''} ${src}`) && !/none given/i.test(fields.ASSETS || '');
  if (!src) out.push({ rule: 'direction-palette-source', detail: 'PALETTE-SOURCE is missing: name where the colours come from (a photograph of the material or the place, sampled with `palette sample <image>`; a named reference; or the brand\'s own colours), not the category (style.md, "Palette from a source")' });
  else {
    const proper = src.split(/\s+/).slice(1).some((w) => /^[A-Z][a-z]{2,}/.test(w));
    if (SOURCE_GENERIC.test(src) || (!SOURCE_CUE.test(src) && !proper)) out.push({ rule: 'direction-palette-source', detail: `PALETTE-SOURCE ("${src.slice(0, 60)}") names a mood, not a source; name the photograph, material, place, named reference or brand colours the hexes were taken from` });
  }
  const hits = defaultsInHexes(hexesIn(fields.COLOUR), { ground: (fields.GROUND || '').toLowerCase().match(/^\s*(light|mid|dark)\b/)?.[1] });
  if (hits.length && !brandGiven) out.push({ rule: 'direction-default-palette', detail: `COLOUR pairs ${hits.map((h) => `${h.ground} with ${h.accent} (${h.name})`).join('; ')}: an AI-default palette (\`palette --defaults\`). Take the colours from the source instead, or say in ASSETS that these are the brand's own colours` });
  return out;
}

// Does the built page match the direction it declared? Ground drift and an undeclared two-tone
// headline are the house-style tells in a build.
export function checkBuild(style, fields) {
  const out = [];
  const add = (rule, detail) => out.push({ rule, detail });
  const declared = (fields?.GROUND || '').toLowerCase().match(/^\s*(light|mid|dark)\b/)?.[1];
  if (declared && style.ground !== 'unknown' && style.ground !== declared) add('style-drift', `the direction says a ${declared} ground; the page renders ${style.ground} (dark ${Math.round(style.dark * 100)}%, light ${Math.round(style.light * 100)}% of pixels). Build the ground that was chosen, or change the direction and its why`);
  if (style.twoToneCount && !/two[- ]tone/i.test(fields?.TOOLS || '')) add('reflex-two-tone', `${style.twoToneCount} headline(s) set two-tone (part ink, part greyed out): "${style.twoToneExamples[0]}". The direction didn't choose it; set the line in one tone, or earn it in TOOLS`);
  if (style.display && isOverusedFace(style.display) && !FACE_EXCUSE.test(`${fields?.TYPE || ''} ${fields?.ASSETS || ''}`)) add('overused-face', `the display face is "${style.display}", a training-data default (new-work.md); pick a face from the subject's world unless the brand already uses it`);
  if (style.display && !isGenericFace(style.display) && fields?.TYPE && !fields.TYPE.toLowerCase().includes(style.display)) add('type-drift', `the display face renders as "${style.display}", which the TYPE line doesn't name; build the type that was chosen`);
  return out;
}

// --- Variety across a round ------------------------------------------------------------------
// A round where most outputs share the ground, the headline treatment or the display face has a
// house look: the briefs were different, the answers weren't.
// darkLed: pages whose ground or first screen is dark (the house-look tell); ground: any one ground.
export const VARIETY = { darkLed: 0.5, ground: 0.85, twoTone: 0.4, face: 0.5, accent: 0.5, minPages: 3 };

export function judgeVariety(styles, limits = VARIETY) {
  const n = styles.length;
  const findings = [];
  const count = (key) => { const m = new Map(); for (const s of styles) { const v = key(s); if (v) m.set(v, (m.get(v) || 0) + 1); } return [...m.entries()].sort((a, b) => b[1] - a[1]); };
  const grounds = count((s) => s.ground !== 'unknown' && s.ground);
  const faces = count((s) => !isGenericFace(s.display) && s.display);
  const accents = count((s) => s.accent && s.accent !== 'none' && s.accent);
  const twoTone = styles.filter((s) => s.headline === 'two-tone' || s.twoToneCount > 0).length;
  if (n >= limits.minPages) {
    const darkLed = styles.filter((s) => s.ground === 'dark' || s.firstScreen === 'dark').length;
    const [g, gc] = grounds[0] || [];
    if (darkLed / n >= limits.darkLed) findings.push({ rule: 'ground-monoculture', detail: `${darkLed} of ${n} pages lead dark (dark ground or dark first screen); dark is a toolbox treatment a brief earns, not the default stage (style.md)` });
    else if (g && gc / n >= limits.ground) findings.push({ rule: 'ground-monoculture', detail: `${gc} of ${n} pages are ${g}; the briefs differ, the ground didn't. Each direction picks light, mid or dark from its own brief (style.md)` });
    if (twoTone >= 2 && twoTone / n >= limits.twoTone) findings.push({ rule: 'two-tone-reflex', detail: `${twoTone} of ${n} pages set a headline two-tone (part ink, part greyed out); it is a toolbox treatment, earned by a brief, not a house voice` });
    const [f, fc] = faces[0] || [];
    const [a, ac] = accents[0] || [];
    if (a && ac >= 3 && ac / n >= limits.accent) findings.push({ rule: 'same-accent', detail: `${ac} of ${n} pages lead with the same accent (${a}); colour comes from each brief's subject and brand, not a house accent` });
    if (f && fc >= 3 && fc / n >= limits.face) findings.push({ rule: 'same-type', detail: `${fc} of ${n} pages use "${f}" as the display face; choose type from each subject's world` });
  }
  return { pages: n, grounds: Object.fromEntries(grounds), darkLed: styles.filter((s) => s.ground === 'dark' || s.firstScreen === 'dark').length, twoTone, faces: Object.fromEntries(faces), accents: Object.fromEntries(accents), findings };
}

// The first screen, judged on its own, before anyone scrolls or taps. Two questions:
//
// Impact (sites, landings, posters, editorial): does the opening catch you, or does it read as a
// dated slide? In blind round 5 a juice landing had good scroll scenes in the middle and an opening
// the rater called "a 2019 PowerPoint in school": the headline stacked a word per line in the left
// half, a stock photo boxed in the right half, a paragraph of body copy and a button pair under it.
// Each of those is fine alone; three or more together is the slide template.
//
// Purpose (phone apps, product and data screens): from the first screen alone, can a stranger say
// what this is and what to tap first? In round 5 a swim-lesson app's Home showed "This week", a
// strip of weekday letters, dates, fractions and "1 credit" tiles; the rater "didn't even really
// understand what it's for". The flow gate passed it: it walks the taps, it doesn't read the screen.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch, toUrl, sleep } from './cdp.mjs';

export const IMPACT = {
  tells: 3, // dated-slide tells on one desktop screen that fail it
  splitMin: 0.3, splitMax: 0.7, // the picture takes this share of the width in a side-by-side split
  bleed: 0.95, // a picture this wide is full bleed, not a box
  stackLines: 4, stackWords: 2.2, // a headline of 4+ lines at about two words a line is a word stack
  heroWords: 24, // a paragraph this long in the opening is slide body copy
};
export const PURPOSE = {
  crypticShare: 0.5, // share of the first screen's text items that are bare numbers, letters or times
  crypticMin: 8,
  rivals: 3, // filled buttons of about the same size: no first tap
};
export const IMPACT_TYPES = ['landing', 'product', 'portfolio', 'editorial', 'poster', 'opening', 'pricing', 'email', 'deck'];
export const PURPOSE_TYPES = ['app', 'dashboard', 'settings', 'dataviz'];
const ALIASES = { site: 'landing', home: 'landing', blog: 'editorial', event: 'poster', mobile: 'app', phone: 'app', 'mobile-app': 'app', 'mobile-screen': 'app', 'app-home': 'dashboard', 'dense-dashboard': 'dashboard', onboarding: 'settings' };
export const resolveKind = (type, { app } = {}) => {
  if (app) return 'purpose';
  const t = type && (ALIASES[type] || type);
  if (PURPOSE_TYPES.includes(t)) return 'purpose';
  return 'impact';
};

// Words that never say what a product is for: task verbs, time words and filler.
const STOP = new Set(('a an and are as at be but by can for from has have how i in into is it its my of on or our out so than that the their them then this to up was we what when where which who will with you your ' +
  'book booking find get pick choose see open tap add send make check use start confirm view show set go do act deal fast quick right now today one two three main thing things want need needs most very each every ' +
  'they there here time when has had missed miss also new just like more less really').split(' '));
export const stem = (w) => w.toLowerCase().replace(/[’']s$/, '').replace(/(ing|ers|er|ies|es|s|ed)$/, '');
export function purposeWords({ words, task } = {}) {
  const src = words ? String(words).split(/[,;]+/) : String(task || '').split(/\s+/);
  const out = new Set();
  for (const raw of src) for (const w of raw.toLowerCase().match(/[a-z0-9\u00c0-\u024f][a-z0-9\u00c0-\u024f-]*/g) || []) {
    if (w.length < 3 || STOP.has(w) || /^\d+$/.test(w)) continue;
    out.add(stem(w));
  }
  return [...out];
}

// A text item says nothing on its own when it has no word of three or more letters: "M", "30",
// "5/8", "17:15", "1".
export const isCryptic = (t) => !/[a-z\u00c0-\u024f]{3,}/i.test(String(t || ''));

const PROBE = String.raw`(() => {
  const vw = document.documentElement.clientWidth, vh = innerHeight;
  const visible = (el) => { const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < 0.05) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const inFold = (r) => r.bottom > 1 && r.top < vh - 1 && r.right > 1 && r.left < vw - 1;
  const parse = (c) => { const m = c && c.match(/rgba?\(([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+))?/); return m ? [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]] : null; };
  const sel = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : el.classList[0] ? '.' + el.classList[0] : '');
  const all = [...document.body.querySelectorAll('*')].filter((el) => !['SCRIPT','STYLE','NOSCRIPT','TEMPLATE','HEAD'].includes(el.tagName) && !el.closest('svg *, template'));
  const vis = all.filter(visible);
  // Chrome: a bar along the top (site header) and a bar along the bottom (tab bar, buy bar).
  const pinnedOrHeader = (el) => { const cs = getComputedStyle(el); return ['fixed', 'sticky'].includes(cs.position) || el.matches('header, nav, [role=navigation], [role=tablist], [role=banner]'); };
  const bars = vis.filter((el) => { if (!pinnedOrHeader(el)) return false; const r = el.getBoundingClientRect(); return r.width >= vw * 0.6 && r.height <= Math.max(150, vh * 0.2) && (r.top <= 12 || r.bottom >= vh - 12); });
  const top = bars.filter((b) => b.getBoundingClientRect().top <= 12);
  const bottom = bars.filter((b) => b.getBoundingClientRect().bottom >= vh - 12 && b.getBoundingClientRect().top > vh * 0.5);
  const inTop = (el) => top.some((b) => b.contains(el)); const inBottom = (el) => bottom.some((b) => b.contains(el));
  const ownText = (el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').replace(/\s+/g, ' ').trim();
  const isControl = (el) => el.matches('a[href], button, input:not([type=hidden]), select, textarea, [role=button], [role=tab], [role=link], [onclick]');
  const controlOf = (el) => el.closest('a[href], button, [role=button], [role=tab], [role=link], label, [onclick]');
  const blockOf = (el) => { let x = el; while (x.parentElement && x.parentElement !== document.body && getComputedStyle(x).display.startsWith('inline') && !isControl(x)) x = x.parentElement; return x; };
  const textRect = (el) => { const range = document.createRange(); range.selectNodeContents(el); const q = [...range.getClientRects()].filter((q) => q.width > 1 && q.height > 1); if (!q.length) return null; return { left: Math.min(...q.map((q) => q.left)), right: Math.max(...q.map((q) => q.right)), top: Math.min(...q.map((q) => q.top)), bottom: Math.max(...q.map((q) => q.bottom)), lines: new Set(q.map((q) => Math.round(q.top / 4))).size }; };
  // Text items in the first screen: the nearest block that owns text; a control counts once.
  const items = new Map();
  for (const el of vis) {
    const t = ownText(el); if (!t) continue;
    const r = el.getBoundingClientRect(); if (!inFold(r)) continue;
    const c = controlOf(el); const b = c || blockOf(el);
    if (!items.has(b)) items.set(b, { el: b, control: !!c, text: '' });
    items.get(b).text = (items.get(b).text + ' ' + t).trim();
  }
  const text = [...items.values()].map((it) => ({ sel: sel(it.el), text: it.text.slice(0, 80), control: it.control, top: inTop(it.el), bottom: inBottom(it.el), size: Math.round(parseFloat(getComputedStyle(it.el).fontSize)), words: (it.text.match(/[A-Za-z\u00c0-\u024f0-9'’-]+/g) || []).length, tag: it.el.tagName.toLowerCase() }));
  // The headline: the biggest text in the first screen outside the bars.
  let head = null;
  for (const it of items.values()) { if (inTop(it.el) || inBottom(it.el) || it.control) continue; const s = parseFloat(getComputedStyle(it.el).fontSize); if (it.text.replace(/\W/g, '').length < 3) continue; if (!head || s > head.s) head = { el: it.el, s }; }
  let headline = null;
  if (head) {
    let h = head.el; // grow to the heading block that holds every line of it
    const hs = h.closest('h1, h2, h3, [role=heading]'); if (hs && !inTop(hs)) h = hs;
    const tr = textRect(h); const words = (h.textContent.trim().match(/[A-Za-z\u00c0-\u024f0-9'’-]+/g) || []).length;
    if (tr) headline = { sel: sel(h), text: h.textContent.trim().replace(/\s+/g, ' ').slice(0, 90), size: Math.round(head.s), words, lines: tr.lines, rect: { left: Math.round(tr.left), right: Math.round(tr.right), top: Math.round(tr.top), bottom: Math.round(tr.bottom) } };
  }
  // The main picture: the largest image, video, canvas, big SVG or background image in the first screen.
  let pic = null;
  for (const el of vis) {
    if (inTop(el) || inBottom(el) || el.matches('html, body')) continue;
    const isPic = el.matches('img, video, canvas, picture, svg') || /url\(/.test(getComputedStyle(el).backgroundImage);
    if (!isPic || el.parentElement.closest('picture')) continue;
    const r = el.getBoundingClientRect(); if (!inFold(r)) continue;
    const c = { left: Math.max(0, r.left), right: Math.min(vw, r.right), top: Math.max(0, r.top), bottom: Math.min(vh, r.bottom) };
    const area = (c.right - c.left) * (c.bottom - c.top);
    if (area < vw * vh * 0.06) continue;
    if (!pic || area > pic.area) pic = { sel: sel(el), area, rect: { left: Math.round(c.left), right: Math.round(c.right), top: Math.round(c.top), bottom: Math.round(c.bottom) } };
  }
  if (pic) { pic.share = +(pic.area / (vw * vh)).toFixed(2); pic.widthShare = +((pic.rect.right - pic.rect.left) / vw).toFixed(2); delete pic.area; }
  // Buttons: filled or outlined controls in the first screen, outside the bars.
  const ground = (el) => { for (let x = el.parentElement; x; x = x.parentElement) { const c = parse(getComputedStyle(x).backgroundColor); if (c && c[3] > 0.5) return c; } return [255, 255, 255, 1]; };
  const buttons = [];
  for (const el of vis) {
    if (!isControl(el) || inTop(el) || inBottom(el) || el.matches('input[type=checkbox], input[type=radio], input[type=range]')) continue;
    const r = el.getBoundingClientRect(); if (!inFold(r) || r.width < 40 || r.height < 24) continue;
    const cs = getComputedStyle(el); const bg = parse(cs.backgroundColor); const g = ground(el);
    const filled = bg && bg[3] > 0.5 && Math.abs(bg[0] - g[0]) + Math.abs(bg[1] - g[1]) + Math.abs(bg[2] - g[2]) > 60;
    const outlined = parseFloat(cs.borderTopWidth) >= 1 && parseFloat(cs.borderBottomWidth) >= 1 && parseFloat(cs.borderLeftWidth) >= 1;
    buttons.push({ sel: sel(el), label: (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40), filled: !!filled, outlined, colour: filled ? bg.slice(0, 3).join(',') : null, rect: { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom) }, area: Math.round(r.width * r.height) });
  }
  return { vw, vh, headline, pic, buttons, text, bars: { top: top.map(sel), bottom: bottom.map(sel) } };
})()`;

const overlapX = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left);
const overlapY = (a, b) => Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);

// Impact: count the dated-slide tells on one desktop screen.
export function slideTells(m, limits = IMPACT) {
  const tells = [];
  const h = m.headline; const p = m.pic;
  if (h && p && p.widthShare < limits.bleed && p.widthShare >= limits.splitMin && p.widthShare <= limits.splitMax && overlapX(h.rect, p.rect) <= 8) {
    tells.push({ tell: 'split-halves', detail: `headline and picture sit in separate halves (picture ${Math.round(p.widthShare * 100)}% of the width, boxed, no overlap with the type)` });
  }
  if (h && h.lines >= limits.stackLines && h.words / h.lines <= limits.stackWords) tells.push({ tell: 'word-stack', detail: `headline "${h.text.slice(0, 40)}" stacked over ${h.lines} lines at ${(h.words / h.lines).toFixed(1)} words a line` });
  const body = m.text.filter((t) => !t.control && !t.top && !t.bottom && t.size <= 22 && (!h || t.text !== h.text.slice(0, 80))).sort((a, b) => b.words - a.words)[0];
  if (body && body.words >= limits.heroWords) tells.push({ tell: 'body-paragraph', detail: `a ${body.words}-word paragraph in the opening ("${body.text.slice(0, 40)}…")` });
  const filled = m.buttons.filter((b) => b.filled);
  const pair = filled.find((f) => m.buttons.some((o) => o !== f && Math.abs((o.rect.top + o.rect.bottom) / 2 - (f.rect.top + f.rect.bottom) / 2) <= 30 && Math.max(o.rect.left - f.rect.right, f.rect.left - o.rect.right) <= 96));
  if (pair) tells.push({ tell: 'button-pair', detail: `a primary button and a second action side by side under the copy ("${pair.label}")` });
  return tells;
}

// Purpose: does the screen name what it is for, say it in words, and offer one first tap?
export function purposeFindings(m, { words = [], app = false, width, limits = PURPOSE } = {}) {
  const out = [];
  const add = (rule, detail) => out.push({ rule, width, detail });
  const content = m.text.filter((t) => !t.bottom);
  const said = content.filter((t) => !t.control).map((t) => t.text).join(' ').toLowerCase();
  const saidStems = new Set((said.match(/[a-z0-9\u00c0-\u024f][a-z0-9\u00c0-\u024f-]*/g) || []).map(stem));
  const hits = words.filter((w) => saidStems.has(w) || [...saidStems].some((s) => s.length >= 4 && (s.startsWith(w) || w.startsWith(s))));
  if (words.length && !hits.length) add('purpose-unnamed', `the first screen never names what this is for: none of ${words.map((w) => `"${w}"`).join(', ')} appears in its headings, labels or text (tab bar and buttons don't count). Say it where the eye lands first: a title or a one-line summary that names the thing ("Swim lessons", "Theo's next lesson")`);
  const cryptic = content.filter((t) => isCryptic(t.text));
  const share = content.length ? cryptic.length / content.length : 0;
  if (cryptic.length >= limits.crypticMin && share >= limits.crypticShare) add('cryptic-first-screen', `${cryptic.length} of ${content.length} text items on the first screen are bare numbers, letters or times (${cryptic.slice(0, 8).map((t) => `"${t.text}"`).join(' ')}): a stranger can't tell what they mean. Label them in words ("1 catch-up credit", "5 of 8 lessons to the Splash badge") or cut the ones that don't help the first tap`);
  if (app) {
    const filled = m.buttons.filter((b) => b.filled);
    if (!filled.length) add('no-first-action', 'no filled button on the first screen: the first tap of the core task should be the strongest control in view, in thumb reach');
    else {
      const big = Math.max(...filled.map((b) => b.area));
      const rivals = filled.filter((b) => b.area >= big * 0.7);
      if (rivals.length >= limits.rivals) add('competing-actions', `${rivals.length} filled buttons of about the same size (${rivals.slice(0, 4).map((b) => `"${b.label}"`).join(', ')}): nothing says which to tap first. One primary, the rest quieter`);
    }
  }
  return { findings: out, hits, cryptic: cryptic.length, items: content.length, share: +share.toFixed(2) };
}

export function judgeFirstScreen(m, { kind, width, words = [], app = false, limits = {} } = {}) {
  const findings = [];
  let tells = [];
  let purpose = null;
  if (kind === 'impact' && width >= 900) {
    tells = slideTells(m, { ...IMPACT, ...limits.impact });
    if (tells.length >= (limits.impact?.tells ?? IMPACT.tells)) findings.push({ rule: 'dated-slide', width, detail: `the opening reads as a slide template: ${tells.map((t) => t.detail).join('; ')}. Commit to one idea: a full-bleed picture with the type set into it, type as the image, or one object that owns the screen (first-screen.md)` });
  }
  if (kind === 'purpose') { purpose = purposeFindings(m, { words, app, width, limits: { ...PURPOSE, ...limits.purpose } }); findings.push(...purpose.findings); }
  return { findings, tells, purpose };
}

export async function measureFirstScreen(target, { kind = 'impact', widths, words = [], app = false, outDir, browser, settleMs = 1500, navTimeoutMs = 30000, limits } = {}) {
  const url = toUrl(target);
  const ws = widths || (kind === 'purpose' ? (app ? [390] : [1440, 390]) : [1440, 390]);
  if (outDir) mkdirSync(outDir, { recursive: true });
  const own = !browser;
  const b = browser || await launch();
  const views = []; const findings = [];
  try {
    const page = await b.newPage();
    for (const width of ws) {
      const phone = width < 600;
      await page.send('Emulation.setDeviceMetricsOverride', { width, height: phone ? 844 : 900, deviceScaleFactor: 1, mobile: phone });
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      await page.goto(url, { timeoutMs: navTimeoutMs });
      await sleep(settleMs);
      await page.eval(`(document.getAnimations ? document.getAnimations() : []).forEach((a) => { try { if (a.effect && a.effect.getTiming().iterations !== Infinity) a.finish(); } catch {} })`);
      const m = await page.eval(PROBE);
      const j = judgeFirstScreen(m, { kind, width, words, app, limits });
      if (outDir) await page.screenshot(join(outDir, `first-screen-${width}.png`), { captureBeyondViewport: false });
      views.push({ width, headline: m.headline, picture: m.pic, buttons: m.buttons.length, tells: j.tells.map((t) => t.tell), ...(j.purpose && { named: j.purpose.hits, cryptic: `${j.purpose.cryptic}/${j.purpose.items}` }), bars: m.bars });
      findings.push(...j.findings);
    }
    await page.close();
  } finally { if (own) await b.close(); }
  // Measured with prefers-reduced-motion: reduce and finite animations finished, so the settled screen is
  // judged (not a frame mid-entrance). Say so: an opening that only exists with motion is not seen here.
  return { kind, words, views, findings, reducedMotion: true };
}

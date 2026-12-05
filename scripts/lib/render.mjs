// Render a page across widths × themes (+ zoom) and find layout breaks.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch, toUrl } from './cdp.mjs';

// Wait (up to maxMs) until finite animations and transitions are done, so an opening that slides display
// type into place is not caught halfway and reported as overlapping text.
const SETTLE = (maxMs) => `(async () => { const t0 = Date.now(); while (Date.now() - t0 < ${maxMs}) { const n = document.getAnimations().filter((a) => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming?.().endTime)).length; if (!n) return true; await new Promise((r) => setTimeout(r, 200)); } return false; })()`;

// Runs inside the page. Returns findings for the current viewport.
const PROBE = String.raw`(() => {
  const vw = document.documentElement.clientWidth;
  const sel1 = (el) => {
    if (el.id) return '#' + el.id;
    let s = el.tagName.toLowerCase();
    const cls = [...el.classList].slice(0, 2);
    if (cls.length) s += '.' + cls.join('.');
    const p = el.parentElement;
    if (p) { const same = [...p.children].filter((c) => c.tagName === el.tagName); if (same.length > 1) s += ':nth-of-type(' + (same.indexOf(el) + 1) + ')'; }
    return s;
  };
  // Round 10: "text-overflow @768 text" named no element. A bare tag gets its nearest named ancestor and the
  // first words of its text, so the finding can be found in the source.
  const sel = (el) => {
    let s = sel1(el);
    if (!el.id && !el.classList.length) { for (let x = el.parentElement; x && x !== document.body; x = x.parentElement) if (x.id || x.classList.length) { s = sel1(x) + ' ' + s; break; } }
    return s;
  };
  const snip = (el) => { const t = (el.textContent || '').trim().replace(/\s+/g, ' '); return t ? ' "' + (t.length > 24 ? t.slice(0, 24) + '…' : t) + '"' : ''; };
  const visible = (el) => { const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const ownText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const out = [];
  if (document.documentElement.scrollWidth > vw + 1) out.push({ rule: 'h-scroll', selector: 'html', detail: 'page is ' + document.documentElement.scrollWidth + 'px wide at a ' + vw + 'px viewport' });
  const texts = [...document.body.querySelectorAll('*')].filter((el) => !['SCRIPT','STYLE','NOSCRIPT','svg'].includes(el.tagName) && ownText(el) && visible(el));
  for (const el of texts) {
    const cs = getComputedStyle(el);
    if (el.closest('svg')) continue; // SVG <text> has no CSS box: scrollWidth means nothing there (round 10 map labels)
    if (cs.display.startsWith('inline') && cs.display !== 'inline-block' && cs.display !== 'inline-flex') continue;
    if (el.scrollWidth > el.clientWidth + 1 && cs.textOverflow !== 'ellipsis' && !['auto','scroll'].includes(cs.overflowX)) out.push({ rule: 'text-overflow', selector: sel(el), detail: 'text' + snip(el) + ' needs ' + el.scrollWidth + 'px, box is ' + el.clientWidth + 'px' });
  }
  const rectOf = (el) => { const range = document.createRange(); const rs = []; for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent.trim()) { range.selectNodeContents(n); rs.push(...range.getClientRects()); } return rs; };
  // Fixed and sticky bars: content passing under them is normal as long as it can be scrolled clear
  // (the page has matching padding). Text that stays under a bar at every scroll position is a finding.
  const vh = window.innerHeight, y0 = window.scrollY;
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
  const pinnedOf = (el) => { for (let x = el; x && x !== document.body; x = x.parentElement) { const p = getComputedStyle(x).position; if (p === 'fixed' || p === 'sticky') return x; } return null; };
  const bars = [...document.body.querySelectorAll('*')].filter((el) => { const p = getComputedStyle(el).position; if (p !== 'fixed' && p !== 'sticky') return false; if (!visible(el) || getComputedStyle(el).pointerEvents === 'none') return false; const r = el.getBoundingClientRect(); return r.height <= vh * 0.5 && !(el.parentElement && pinnedOf(el.parentElement)); });
  const revealable = (r, bar) => {
    const top = Math.max(0, r.top + y0), h = r.bottom + y0 - top; // a rotated glyph poking above the page top
    const fits = (lo, hi) => hi - lo >= h - 4 && Math.max(0, top + h - hi - 4) <= Math.min(maxScroll, top - lo + 4);
    return fits(0, bar.top) || fits(bar.bottom, vh);
  };
  // Text clipped by an overflow box (rows of a scrolling list below its fold) is drawn only inside that box:
  // clip each rect to its clipping ancestors, and drop what is clipped away entirely.
  const clipOf = (el) => { let c = null; for (let x = el.parentElement; x && x !== document.body && x !== document.documentElement; x = x.parentElement) { const cs = getComputedStyle(x); if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') { const r = x.getBoundingClientRect(); c = c ? { left: Math.max(c.left, r.left), top: Math.max(c.top, r.top), right: Math.min(c.right, r.right), bottom: Math.min(c.bottom, r.bottom) } : { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; } } return c; };
  const clipRects = (el, rs) => { const c = clipOf(el); if (!c) return rs; return rs.map((r) => { const left = Math.max(r.left, c.left), right = Math.min(r.right, c.right), top = Math.max(r.top, c.top), bottom = Math.min(r.bottom, c.bottom); return { left, right, top, bottom, width: right - left, height: bottom - top }; }).filter((r) => r.width > 0 && r.height > 0); };
  const items = texts.slice(0, 400).map((el) => ({ el, rects: clipRects(el, rectOf(el)), pin: pinnedOf(el) }));
  // Text inside its own scroller (a list or panel with overflow auto/scroll) is scrolled clear by that scroller,
  // not by the page: a bar over it is not a fixed overlap (round 10: a hint bar over a scrolling queue).
  const innerScroll = (el) => { for (let x = el.parentElement; x && x !== document.body && x !== document.documentElement; x = x.parentElement) { const cs = getComputedStyle(x); if (/(auto|scroll)/.test(cs.overflowY + cs.overflowX) && (x.scrollHeight > x.clientHeight + 1 || x.scrollWidth > x.clientWidth + 1)) return true; } return false; };
  for (const bar of bars) {
    const br = bar.getBoundingClientRect();
    for (const it of items) {
      if (it.pin || bar.contains(it.el) || innerScroll(it.el)) continue;
      const under = it.rects.filter((r) => Math.min(r.right, br.right) - Math.max(r.left, br.left) > 4);
      if (under.some((r) => !revealable(r, br))) out.push({ rule: 'overlap', selector: sel(it.el) + ' × ' + sel(bar), detail: 'text stays under the ' + getComputedStyle(bar).position + ' bar at every scroll position; pad the content by the bar height' });
    }
  }
  // Text that is still moving (an endless marquee, a looping ticker, anything mid-animation) is not a layout break.
  const moving = new Set(); for (const an of document.getAnimations()) if (an.playState === 'running' && an.effect && an.effect.target) moving.add(an.effect.target);
  const isMoving = (el) => { for (let x = el; x && x !== document.body; x = x.parentElement) if (moving.has(x)) return true; return false; };
  // Display type set tight: line boxes of one heading (or one block split into spans per line) overlap by
  // design when line-height is under the font size. Glyph boxes from neighbouring lines of one block that
  // touch by less than 40% of a line are leading, not a collision.
  const blockOf = (el) => { for (let x = el; x && x !== document.body; x = x.parentElement) { const d = getComputedStyle(x).display; if (!d.startsWith('inline') && d !== 'contents') return x; } return document.body; };
  const tight = (el) => { const cs = getComputedStyle(el); const lh = parseFloat(cs.lineHeight), fs = parseFloat(cs.fontSize); return Number.isFinite(lh) && fs > 0 && lh / fs < 1.05; };
  const headOf = (el) => el.closest('h1,h2,h3,h4,h5,h6,[role=heading]');
  // Rotated or skewed letters (kinetic display type: each letter leans) have bounding boxes that touch their
  // neighbours while the glyphs do not: round 10 flagged every wind-tugged headline.
  const turned = (el) => { const stop = blockOf(el).parentElement; for (let x = el; x && x !== stop; x = x.parentElement) { const cs = getComputedStyle(x); if (cs.rotate && cs.rotate !== 'none' && parseFloat(cs.rotate) !== 0) return true; const m = /matrix\(([^)]+)\)/.exec(cs.transform); if (m) { const [, b, c] = m[1].split(',').map(Number); if (Math.abs(b) > 0.005 || Math.abs(c) > 0.005) return true; } } return false; };
  const svgText = (el) => !!el.closest('svg');
  for (const it of items) { it.block = blockOf(it.el); it.head = headOf(it.el); it.moving = isMoving(it.el); it.turned = turned(it.el); }
  let pairs = 0;
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j];
    if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
    if (!a.pin !== !b.pin) continue; // flow text vs a pinned bar: judged by the scroll check above
    if (a.moving || b.moving) continue;
    if (a.turned && b.turned && (a.block === b.block || a.head === b.head)) continue;
    if (svgText(a.el) && svgText(b.el) && a.el.closest('svg') === b.el.closest('svg') && ((a.el.textContent || '').trim().length <= 2 || (b.el.textContent || '').trim().length <= 2)) continue; // a compass N or a sounding digit inside its own map
    if (a.head && a.head === b.head && tight(a.head)) continue;
    const sameBlock = a.block === b.block;
    const hit = a.rects.some((ra) => b.rects.some((rb) => { const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top); if (ox <= 4 || oy <= 4) return false; if (sameBlock && oy < 0.4 * Math.min(ra.height, rb.height)) return false; return true; }));
    if (hit && ++pairs > 40) continue;
    if (hit) out.push({ rule: 'overlap', selector: sel(a.el) + ' × ' + sel(b.el), detail: 'text boxes overlap:' + snip(a.el) + ' and' + snip(b.el) });
  }
  for (const el of document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, [role=button], [onclick]')) {
    if (!visible(el)) continue;
    if (el.tagName === 'A' && el.parentElement && [...el.parentElement.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 24 || r.height < 24) out.push({ rule: 'small-target', selector: sel(el), detail: Math.round(r.width) + '×' + Math.round(r.height) + 'px' });
  }
  return { findings: out, title: document.title };
})()`;

export async function renderMatrix(target, { widths = [390, 768, 1440], themes = ['light', 'dark'], zoom = [2], height = 900, outDir, browser, navTimeoutMs = 30000, settleMaxMs = 3000 } = {}) {
  const url = toUrl(target);
  mkdirSync(outDir, { recursive: true });
  const own = !browser;
  const b = browser || await launch();
  const shots = []; const findings = [];
  try {
    const page = await b.newPage();
    const combos = [];
    for (const w of widths) for (const t of themes) combos.push({ width: w, theme: t, zoom: 1 });
    for (const z of zoom) for (const t of themes) combos.push({ width: Math.max(...widths, 1440), theme: t, zoom: z });
    for (const c of combos) {
      // Browser zoom: the layout viewport shrinks by the zoom factor while the physical width stays.
      await page.send('Emulation.setDeviceMetricsOverride', { width: Math.round(c.width / c.zoom), height: Math.round(height / c.zoom), deviceScaleFactor: c.zoom, mobile: c.width < 600 });
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: c.theme }] });
      await page.goto(url, { timeoutMs: navTimeoutMs });
      await page.eval(SETTLE(settleMaxMs)).catch(() => null);
      const { findings: f, title } = await page.eval(PROBE);
      const path = join(outDir, `${c.width}-${c.theme}${c.zoom > 1 ? `-zoom${c.zoom * 100}` : ''}.png`);
      await page.screenshot(path, { captureBeyondViewport: false });
      shots.push({ ...c, path, title });
      for (const x of f) findings.push({ ...x, width: c.width, theme: c.theme, zoom: c.zoom });
    }
    await page.close();
  } finally { if (own) await b.close(); }
  return { shots, findings };
}

// The rendered skeleton of a page: its sections in order, and for each one how many columns it
// sets side by side, whether a picture runs full-bleed, how large its heading is, its ground, and
// whether it is a grid of same-size cards. A Refine that keeps the before's skeleton and changes
// only colours, fonts and copy is a reskin, however much of the code changed.
import { launch, toUrl, sleep } from './cdp.mjs';

export const RESKIN = 0.6; // share of the before's sections kept in the after (same signature, same order) that makes a reskin

const PROBE = String.raw`(() => {
  const vw = document.documentElement.clientWidth, vh = innerHeight, sy = scrollY;
  const visible = (el) => { const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const skipTag = (el) => ['SCRIPT','STYLE','NOSCRIPT','TEMPLATE','DIALOG','LINK','META'].includes(el.tagName);
  const inFlow = (el) => !['fixed','absolute'].includes(getComputedStyle(el).position);
  // Sections: open wrappers whose children stack vertically until each block is one band of the page.
  const kids = (el) => [...el.children].filter((c) => !skipTag(c) && visible(c) && inFlow(c));
  const stacked = (el) => { const c = kids(el); if (c.length < 2) return c.length === 1; return c.every((x, i) => i === 0 || x.getBoundingClientRect().top >= c[i - 1].getBoundingClientRect().bottom - 4); };
  const out = [];
  const expand = (el, depth) => { const r = el.getBoundingClientRect(); if (depth < 6 && (r.height > vh * 1.6 || el === document.body || el.tagName === 'MAIN') && stacked(el)) { for (const c of kids(el)) expand(c, depth + 1); return; } if (r.width >= vw * 0.5 && r.height >= 120) out.push(el); };
  expand(document.body, 0);
  const lum = (c) => { const m = c.match(/rgba?\(([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+))?/); if (!m || (m[4] !== undefined && +m[4] < 0.5)) return null; return { l: (0.2126 * m[1] + 0.7152 * m[2] + 0.0722 * m[3]) / 255, chroma: Math.max(m[1], m[2], m[3]) - Math.min(m[1], m[2], m[3]) }; };
  const groundOf = (el) => { for (let x = el; x; x = x.parentElement) { const c = lum(getComputedStyle(x).backgroundColor); if (c) return c.l < 0.35 ? 'dark' : c.chroma > 60 ? 'colour' : 'light'; } return 'light'; };
  return out.map((s) => {
    const r = s.getBoundingClientRect();
    const all = [s, ...s.querySelectorAll('*')].filter(visible);
    const media = all.filter((el) => el.matches('img, video, canvas, picture') || getComputedStyle(el).backgroundImage.includes('url('));
    const bleed = media.some((m) => { const q = m.getBoundingClientRect(); return q.width >= vw * 0.9 && q.height >= 200; });
    const split = media.some((m) => { const q = m.getBoundingClientRect(); return q.width >= vw * 0.25 && q.width < vw * 0.9 && q.height >= 160; });
    const inputs = all.filter((el) => el.matches('input:not([type=hidden]), select, textarea')).length;
    const table = all.some((el) => el.matches('table, dl') && el.getBoundingClientRect().height > 80) || all.filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && /^(from\s*)?[£$€]\s?\d/i.test(n.textContent.trim()))).length >= 3;
    const own = (el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
    const quoted = all.filter((el) => el.matches('blockquote, q') || /^[“"«„‘']\S/.test(own(el)) && own(el).length > 20).length;
    const quotes = quoted >= 1 && (quoted >= 2 || /★|stars?|reviews?/i.test(s.textContent));
    let cards = 0;
    for (const p of all) { const c = [...p.children].filter(visible); if (c.length < 3) continue; const sz = c.map((x) => { const q = x.getBoundingClientRect(); return Math.round(q.width / 12) + 'x' + Math.round(q.height / 40); }); const painted = c.filter((x) => { const cs = getComputedStyle(x); return cs.boxShadow !== 'none' || parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderLeftWidth) > 0 || (lum(cs.backgroundColor) && cs.backgroundColor !== getComputedStyle(p).backgroundColor); }); const same = sz.filter((x) => x === sz[0]).length; if (same >= 3 && painted.length >= 3) cards = Math.max(cards, same); }
    const kind = inputs >= 3 ? 'form' : table ? 'table' : quotes ? 'quotes' : cards ? 'cards' : bleed ? 'bleed' : split ? 'split' : 'text';
    const big = Math.max(0, ...all.filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1)).map((el) => parseFloat(getComputedStyle(el).fontSize)));
    return { tag: s.tagName.toLowerCase() + (s.id ? '#' + s.id : s.classList[0] ? '.' + s.classList[0] : ''), top: Math.round(r.top + sy), height: Math.round(r.height), kind, bleed, cards, head: Math.round(big), ground: groundOf(s) };
  });
})()`;

export const signature = (s) => s.kind;

export async function readSkeleton(target, { width = 1440, browser, settleMs = 1200, navTimeoutMs = 30000 } = {}) {
  const own = !browser;
  const b = browser || await launch();
  try {
    const page = await b.newPage();
    await page.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await page.goto(toUrl(target), { timeoutMs: navTimeoutMs });
    await sleep(settleMs);
    const sections = await page.eval(PROBE);
    await page.close();
    return sections.map((s) => ({ ...s, sig: signature(s) }));
  } finally { if (own) await b.close(); }
}

// How much of the before's skeleton survives, in order, in the after: section kinds (form, table,
// quotes, cards, full-bleed picture, picture beside text, text) between the first and the last band
// (the opening and the footer are always there and say nothing).
function lcs(a, b) {
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
  return dp[a.length][b.length];
}
const middle = (secs) => secs.slice(1, -1).map((s) => s.kind);
export function compareSkeletons(before, after, { min = RESKIN } = {}) {
  const a = middle(before); const b = middle(after);
  const kept = lcs(a, b);
  const share = a.length ? +(kept / a.length).toFixed(2) : 0;
  const cardsBefore = a.filter((k) => k === 'cards').length; const cardsAfter = b.filter((k) => k === 'cards').length;
  const findings = [];
  if (a.length >= 3 && share >= min) findings.push({ rule: 'reskin', detail: `${kept} of the before's ${a.length} sections come back as the same kind in the same order (${a.join(' · ')} → ${b.join(' · ')}). The content was poured back into the old skeleton with new colours, type and copy; re-derive the layout from the brand: what leads, what merges, which moment earns a full-bleed picture, what the page can lose (lanes/refine.md)` });
  if (cardsBefore && cardsAfter >= cardsBefore) findings.push({ rule: 'reskin-cards', detail: `the before had ${cardsBefore} section(s) of same-size cards and the after still has ${cardsAfter}; the card grid is the template, not the content` });
  return { kept, share, before: a, after: b, findings };
}

// Signature at hero scale: is the ownable move big enough to be remembered?
// Round 6's laundry app (r6-02) had an ownable idea, machines drawn as washer portholes, and set it at
// thumbnail size in a grid of six; the rater: "a is more clear and distinct … still a needs something
// that sets this app apart". The synth page (r6-04) put its ring of light across the whole opening and
// the wind-farm screen (r6-03) built its plan of turbines and boats as the main panel; both were
// remembered ("with the boats we did something nice"). A signature that only appears small is timid.
//   The build marks its ownable move `data-signature` (or the check gets `--sel`). On the first screen,
//   the largest single instance must cover `hero` of the viewport; one that is not on the first screen
//   at all is off-screen.
import { launch, toUrl, sleep } from './cdp.mjs';

// hero: share of the first viewport the largest instance needs (a tenth: about 450 × 290 at 1440, or
// 180 × 180 on a phone).
export const SIGNATURE = { hero: 0.1 };

const MEASURE = (sel) => String.raw`(() => {
  const vw = innerWidth, vh = innerHeight; const els = [...document.querySelectorAll(${JSON.stringify(sel)})];
  return els.slice(0, 200).map((el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    const vis = Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
    return { sel: el.tagName.toLowerCase() + (el.id ? '#' + el.id : el.classList[0] ? '.' + el.classList[0] : ''), area: +(vis / (vw * vh)).toFixed(3), w: Math.round(r.width), h: Math.round(r.height), hidden: cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05 };
  });
})()`;

// The build contract requires the mark (contract.md, rule 9): a New, Refine or Explore build with no
// data-signature cannot be measured, so the check fails rather than quietly not running.
export const missingMark = () => ({ rule: 'missing-signature-mark', detail: 'nothing on the page is marked data-signature. The build contract requires the ownable move to carry data-signature (contract.md, rule 9), so the signature check always runs: mark the element that is the move (the plan, the stage, the porthole), not a caption next to it (first-screen.md, "Signature at hero scale")' });

export function judgeSignature(items, { limits = SIGNATURE } = {}) {
  const shown = items.filter((i) => !i.hidden);
  const largest = shown.slice().sort((a, b) => b.area - a.area)[0] || null;
  const findings = [];
  if (!largest || largest.area === 0) findings.push({ rule: 'timid-signature', detail: `the signature (${items[0]?.sel || 'marked element'}) is not on the first screen. The ownable move opens the page at hero scale, or nobody remembers it (first-screen.md, "Signature at hero scale")` });
  else if (largest.area < limits.hero) findings.push({ rule: 'timid-signature', detail: `the signature's largest instance (${largest.sel}, ${largest.w}×${largest.h}) covers ${Math.round(largest.area * 100)}% of the first screen${shown.length > 1 ? ` (${shown.length} instances, all small)` : ''}; at hero scale it covers ${Math.round(limits.hero * 100)}%+. Give the ownable move one big moment on the first screen (for a laundry app drawn as portholes: the free machine as one big porthole, not six thumbnails) (first-screen.md, "Signature at hero scale")` });
  return { largest, count: shown.length, findings };
}

export async function readSignature(target, { width = 1440, height = 900, sel = '[data-signature]', openMs = 1500, browser, navTimeoutMs = 30000, limits = SIGNATURE } = {}) {
  const own = !browser; const b = browser || await launch();
  try {
    const page = await b.newPage();
    await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
    await page.goto(toUrl(target), { timeoutMs: navTimeoutMs });
    await sleep(openMs);
    const items = await page.eval(MEASURE(sel));
    if (!items.length) return { width, sel, found: false, items, findings: [] };
    return { width, sel, found: true, ...judgeSignature(items, { limits }), items: items.slice(0, 12) };
  } finally { if (own) await b.close(); }
}

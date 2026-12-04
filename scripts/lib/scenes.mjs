// Scenes: does a scroll story have a signature animation and designed transitions between its scenes?
// Round 6's night-train page (r6-01, the only loss) was a cinematic brief judged by calm limits: its
// scenes met at hard horizontal edges (a photograph stopping dead on a navy block), and the only thing
// that moved through the journey was a small clock in the header. The rater: "the transitions are
// awful and there is no good animation"; the no-skills page with a moving train won.
//   1. Signature: one animation tied to the concept that carries through the story. Marked
//      `data-motion="signature"` in the build; unmarked, the largest element that keeps moving across
//      the scroll range (a sticky or parallax object, a transform scrubbed by scroll) or a real-time
//      canvas or video. A one-shot load animation is an opening, not a signature.
//   2. Seams: every scene change is designed (a feather, a shape, an overlap, a scroll-linked colour
//      morph, a pinned cross-fade). A full-width straight edge where the colour jumps is a hard cut.
import { launch, toUrl, sleep } from './cdp.mjs';

// seamJump: mean colour jump (RGB sum, 0–765) across an edge; seamCols: share of columns that jump on
// the same row; band: rows averaged each side; chrome: an edge at the same viewport row in this share
// of shots is fixed chrome (a header bar), not a seam. signature*: peak area share of the viewport,
// share of the scroll range it keeps moving over, and how many stops it changes at.
export const SCENES = { seamJump: 90, seamCols: 0.85, band: 6, chrome: 0.5, sigArea: 0.1, sigSpan: 0.3, sigStops: 3, canvasArea: 0.2, hardCuts: 2 };

const EDGES = (b64, band, jump, cols) => String.raw`(async () => {
  const img = new Image(); img.src = 'data:image/jpeg;base64,${b64}'; await img.decode();
  const W = img.width, H = img.height; const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, W, H).data;
  const B = ${band}; const step = 2; const out = [];
  const colsAt = (y) => { let n = 0, sum = 0, cnt = 0; for (let cx = 0; cx < W; cx += step) { let a = [0,0,0], b = [0,0,0]; for (let k = 1; k <= B; k++) { const i = ((y - k) * W + cx) * 4, j = ((y + k) * W + cx) * 4; a[0] += d[i]; a[1] += d[i+1]; a[2] += d[i+2]; b[0] += d[j]; b[1] += d[j+1]; b[2] += d[j+2]; } const dj = (Math.abs(a[0]-b[0]) + Math.abs(a[1]-b[1]) + Math.abs(a[2]-b[2])) / B; sum += dj; cnt++; if (dj >= ${jump}) n++; } return { share: n / cnt, mean: sum / cnt }; };
  let last = -99;
  for (let y = B + 1; y < H - B - 1; y++) { const r = colsAt(y); if (r.share >= ${cols} && y - last > B * 2) { out.push({ y, share: +r.share.toFixed(2), mean: Math.round(r.mean) }); last = y; } }
  return { W, H, edges: out };
})()`;

// Candidates for the signature: big things that can move. Tagged once, then read at every stop.
const TAG = String.raw`(() => {
  const vw = innerWidth, vh = innerHeight; let n = 0;
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect(); if (r.width * r.height < vw * vh * 0.03) continue;
    const cs = getComputedStyle(el); const tag = el.tagName.toLowerCase();
    const media = ['canvas', 'video', 'svg', 'img', 'picture'].includes(tag);
    const moving = cs.transform !== 'none' || cs.position === 'sticky' || cs.position === 'fixed' || (el.getAnimations && el.getAnimations().length) || el.dataset.motion === 'signature';
    if (media || moving || cs.willChange !== 'auto') el.setAttribute('data-apollo-sig', String(n++));
    if (n > 200) break;
  }
  return n;
})()`;
const READ = String.raw`(() => {
  const vw = innerWidth, vh = innerHeight; const out = {};
  for (const el of document.querySelectorAll('[data-apollo-sig]')) {
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    const vis = Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
    out[el.getAttribute('data-apollo-sig')] = { area: vis / (vw * vh), docTop: Math.round(r.top + scrollY), top: Math.round(r.top), left: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height), t: cs.transform, o: cs.opacity, clip: cs.clipPath, tag: el.tagName.toLowerCase(), marked: el.dataset.motion === 'signature',
      sel: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.classList.length ? '.' + [...el.classList].slice(0, 2).join('.') : ''), anim: el.getAnimations ? el.getAnimations().filter((a) => a.playState === 'running' && (a.effect?.getTiming().iterations === Infinity || a.timeline?.constructor?.name !== 'DocumentTimeline')).length : 0 };
  }
  return { y: scrollY, vw, vh, els: out };
})()`;

// The signature from per-stop reads: changes in transform, opacity, clip, size or document position
// (sticky, parallax) while in view. `pixels` holds canvas and video pixel changes over time.
export function judgeSignature(reads, { pixels = {}, maxScroll = 0, limits = SCENES } = {}) {
  const ids = new Set(reads.flatMap((r) => Object.keys(r.els)));
  const cands = [];
  for (const id of ids) {
    const seq = reads.map((r) => ({ y: r.y, ...r.els[id] })).filter((s) => s.area !== undefined);
    if (!seq.length) continue;
    const peak = Math.max(...seq.map((s) => s.area));
    // A screen-wide layer that only fades or recolours (a sky, a scrim) is a scene device, not a
    // signature; position counts only when it moves at its own rate (parallax), not with the page
    // (normal flow) or with the screen (fixed, pinned).
    const wide = peak >= 0.8;
    const shape = (s) => [s.t, s.clip, s.w, s.h].concat(wide ? [] : [s.o]).join('|');
    let changes = 0; const ys = [];
    for (let i = 1; i < seq.length; i++) {
      const a = seq[i - 1], c = seq[i];
      if (!(c.area > 0.01 || a.area > 0.01)) continue;
      const dTop = c.top - a.top, dY = c.y - a.y;
      const parallax = !wide && Math.abs(dTop) > 8 && Math.abs(dTop + dY) > 8;
      if (shape(c) !== shape(a) || parallax) { changes++; ys.push(c.y); }
    }
    const span = maxScroll > 0 && ys.length ? (Math.max(...ys) - Math.min(...ys)) / maxScroll : 0;
    const first = seq[0]; const px = pixels[id] || 0;
    const live = (first.tag === 'canvas' || first.tag === 'video') && px > 0.02 && peak >= limits.canvasArea;
    const loop = seq.some((s) => s.anim > 0) && peak >= limits.sigArea;
    const scrubbed = changes >= limits.sigStops && span >= limits.sigSpan && peak >= limits.sigArea;
    cands.push({ id, sel: first.sel, tag: first.tag, marked: seq.some((s) => s.marked), peak: +peak.toFixed(2), changes, span: +span.toFixed(2), live, loop, moves: scrubbed || live || loop });
  }
  const marked = cands.filter((c) => c.marked);
  const moving = cands.filter((c) => c.moves).sort((a, b) => b.peak - a.peak);
  const signature = marked.find((c) => c.moves || c.changes >= 2 || c.live) || moving[0] || null;
  const findings = [];
  if (marked.length && !marked.some((c) => c.moves || c.changes >= 2 || c.live)) findings.push({ rule: 'no-signature-motion', detail: `the element marked data-motion="signature" (${marked[0].sel}) does not move through the story (changes at ${marked[0].changes} stops). The signature carries the concept across the scroll range or plays in real time (motion-standard.md, "Signature motion")` });
  else if (!signature) findings.push({ rule: 'no-signature-motion', detail: `nothing big keeps moving through the story: no element of ${Math.round(limits.sigArea * 100)}%+ of the viewport changes across ${Math.round(limits.sigSpan * 100)}%+ of the scroll range, and no real-time canvas or video. A one-shot opening or a small ticker is not a signature. Build one animation tied to the concept (the train crossing the map, the object turning as you read) and mark it data-motion="signature" (motion-standard.md, "Signature motion")` });
  return { signature, candidates: cands.sort((a, b) => b.peak - a.peak).slice(0, 8), findings };
}

// Seams from per-shot edges: drop fixed chrome (same viewport row in many shots), then merge by
// document position.
export function judgeSeams(shots, { scale = 1, limits = SCENES } = {}) {
  const rows = new Map();
  for (const s of shots) for (const e of s.edges) { const k = Math.round(e.y / 4); rows.set(k, (rows.get(k) || 0) + 1); }
  const chrome = new Set([...rows.entries()].filter(([, n]) => n / shots.length >= limits.chrome).map(([k]) => k));
  // An edge that sits at the same viewport row in a neighbouring shot while the page scrolled is pinned to
  // the screen (a fixed bar, a fixed frame, a sticky band), not a seam between scenes: real seams move with
  // the document. Caught even when the fixed element shows in fewer shots than the chrome share.
  const tol = 4 * scale + 2;
  const pinned = (i, e) => [shots[i - 1], shots[i + 1]].some((n) => n && Math.abs(n.y - shots[i].y) > 8 && n.edges.some((f) => Math.abs(f.y - e.y) <= tol));
  const cuts = [];
  for (const [i, s] of shots.entries()) for (const e of s.edges) {
    if (chrome.has(Math.round(e.y / 4)) || chrome.has(Math.round(e.y / 4) - 1) || chrome.has(Math.round(e.y / 4) + 1)) continue;
    if (pinned(i, e)) continue;
    const doc = Math.round(s.y + e.y / scale);
    if (!cuts.some((c) => Math.abs(c.y - doc) < 24)) cuts.push({ y: doc, share: e.share, jump: e.mean });
  }
  cuts.sort((a, b) => a.y - b.y);
  const findings = cuts.length >= limits.hardCuts ? [{ rule: 'hard-cut-scenes', detail: `${cuts.length} scene changes are hard cuts: full-width straight edges where the colour jumps (at ${cuts.slice(0, 6).map((c) => `${c.y}px`).join(', ')}). Design each scene change: a feathered edge, a shape, an overlap that crosses the seam, a scroll-linked colour morph or a pinned cross-fade (motion-standard.md, "Scene transitions")` }] : [];
  return { cuts, findings };
}

export async function readScenes(target, { width = 1440, height = 900, stops = 24, settleMs = 350, openMs = 2500, browser, navTimeoutMs = 30000, limits = SCENES } = {}) {
  const own = !browser; const b = browser || await launch();
  try {
    const lab = await b.newPage();
    const page = await b.newPage();
    await page.send('Page.bringToFront').catch(() => {});
    await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
    await page.goto(toUrl(target), { timeoutMs: navTimeoutMs });
    await sleep(openMs);
    await page.eval(`(() => { const s = document.createElement('style'); s.textContent = 'html,body{scroll-behavior:auto !important}'; document.head.appendChild(s); return true; })()`);
    await page.eval(TAG);
    const maxScroll = await page.eval('Math.max(0, document.documentElement.scrollHeight - innerHeight)');
    const n = maxScroll > 0 ? Math.min(stops, Math.max(4, Math.ceil(maxScroll / (height * 0.5)) + 1)) : 1;
    const reads = []; const shots = []; const pixels = {}; const scale = 0.5;
    for (let i = 0; i < n; i++) {
      const y = n === 1 ? 0 : Math.round((maxScroll * i) / (n - 1));
      await page.eval(`(() => { window.scrollTo({ top: ${y}, behavior: 'instant' }); dispatchEvent(new Event('scroll')); return true; })()`);
      await page.eval('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))');
      await sleep(settleMs);
      const r = await page.eval(READ); reads.push(r);
      const { data } = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 80, clip: { x: 0, y: r.y, width, height, scale } });
      const e = await lab.eval(EDGES(data, limits.band, limits.seamJump, limits.seamCols));
      shots.push({ y: r.y, edges: e.edges });
      // Real-time media in view: compare two captures of each big canvas or video 400ms apart.
      for (const [id, el] of Object.entries(r.els)) {
        if (!['canvas', 'video'].includes(el.tag) || el.area < limits.canvasArea || pixels[id] !== undefined) continue;
        const clip = { x: Math.max(0, el.left), y: r.y + Math.max(0, el.top), width: Math.min(width, el.w), height: Math.min(height, el.h), scale: 0.25 };
        const a = (await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 70, clip })).data;
        await sleep(400);
        const c = (await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 70, clip })).data;
        pixels[id] = await lab.eval(String.raw`(async () => { const load = async (s) => { const i = new Image(); i.src = 'data:image/jpeg;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; }; const p = await load('${a}'), q = await load('${c}'); let n = 0; for (let k = 0; k < p.length; k += 4) if (Math.abs(p[k] - q[k]) + Math.abs(p[k+1] - q[k+1]) + Math.abs(p[k+2] - q[k+2]) > 30) n++; return n / (p.length / 4); })()`);
      }
    }
    const sig = judgeSignature(reads, { pixels, maxScroll, limits });
    const seams = judgeSeams(shots, { scale, limits });
    return { width, height, maxScroll, stops: n, signature: sig.signature, candidates: sig.candidates, cuts: seams.cuts, findings: [...sig.findings, ...seams.findings] };
  } finally { if (own) await b.close(); }
}

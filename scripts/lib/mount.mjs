// Hidden-mount and resize robustness: does the page still render when it starts hidden or at the wrong size?
// Round 7: the rater loaded the hidden side of a case in a 0×0 frame. A WebGL flock page set up its canvas
// at 0×0, never listened for a resize and stayed a blank sky when shown: the rater scored it 1, "cant see any
// animation, b is broken". The same page opened directly was fine. Real visitors hit the same path: a page
// opened in a background tab, inside a preview frame, an embed that is shown later, a phone rotated or a
// window resized. A page has to recover from all of them.
//   direct   open the page at the size, take two frames 0.7s apart (what it looks like, does it move)
//   mount    load the same page in a 0×0 frame, wait, then show it at the size; the same two frames
//   resize   open the page at the phone size, resize to the size, check every canvas follows its box
// Fails `hidden-mount-blank` (shown after a 0×0 start, the screen is mostly empty where the direct load is
// not), `hidden-mount-frozen` (the direct load moves, the mounted one stands still), `canvas-not-resized`
// (a canvas backing store that kept its old size or shape after a resize or a hidden start) and, with
// expectMotion, `no-early-motion` (nothing on the first screen moves within the first 2 s).
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { launch, sleep, toUrl } from './cdp.mjs';

export const MOUNT = { hiddenMs: 2000, shownMs: 2000, gapMs: 700, blankShare: 0.5, minInk: 0.04, moveLum: 0.6, frozenShare: 0.25, aspectTol: 0.12, minRes: 0.4 };

// Pixel statistics computed in the browser from a screenshot (no image library): `ink` is the share of
// pixels that differ from the most common colour, `detail` the share of small cells with visible variation.
const STATS = (a, b) => `(async () => {
  const load = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const W = 160, H = 100;
  const px = async (src) => { const i = await load(src); const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.drawImage(i, 0, 0, W, H); return g.getImageData(0, 0, W, H).data; };
  const lum = (d) => { const l = new Float32Array(W * H); for (let k = 0; k < W * H; k++) l[k] = 0.2126 * d[k * 4] + 0.7152 * d[k * 4 + 1] + 0.0722 * d[k * 4 + 2]; return l; };
  const da = await px(${JSON.stringify(a)}); const la = lum(da);
  const counts = new Map(); for (let k = 0; k < W * H; k++) { const key = (da[k * 4] >> 4) + ',' + (da[k * 4 + 1] >> 4) + ',' + (da[k * 4 + 2] >> 4); counts.set(key, (counts.get(key) || 0) + 1); }
  let mode = null, best = -1; for (const [key, n] of counts) if (n > best) { best = n; mode = key; }
  const [mr, mg, mb] = mode.split(',').map((v) => Number(v) * 16 + 8);
  let ink = 0; for (let k = 0; k < W * H; k++) if (Math.abs(da[k * 4] - mr) + Math.abs(da[k * 4 + 1] - mg) + Math.abs(da[k * 4 + 2] - mb) > 40) ink++;
  let cells = 0, busy = 0; for (let y = 0; y + 5 <= H; y += 5) for (let x = 0; x + 5 <= W; x += 5) { let s = 0, s2 = 0; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { const v = la[(y + j) * W + x + i]; s += v; s2 += v * v; } const sd = Math.sqrt(Math.max(0, s2 / 25 - (s / 25) ** 2)); cells++; if (sd > 4) busy++; }
  let diff = null; ${b ? `const lb = lum(await px(${JSON.stringify(b)})); let t = 0; for (let k = 0; k < W * H; k++) t += Math.abs(la[k] - lb[k]); diff = t / (W * H);` : ''}
  return { ink: +(ink / (W * H)).toFixed(3), detail: +(busy / cells).toFixed(3), diff: diff === null ? null : +diff.toFixed(2) };
})()`;

// Every visible canvas: its box and its backing store (in the page and, for the mounted copy, in the frame).
const CANVASES = (doc = 'document', win = 'window') => `(() => { try { const d = ${doc}; const w = ${win}; if (!d) return null; const dpr = w.devicePixelRatio || 1;
  return [...d.querySelectorAll('canvas')].map((c) => { const r = c.getBoundingClientRect(); const s = w.getComputedStyle(c);
    return { id: c.id || c.className || 'canvas', cw: Math.round(r.width), ch: Math.round(r.height), bw: c.width, bh: c.height, dpr, shown: r.width >= 100 && r.height >= 100 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05 }; }).filter((c) => c.shown);
} catch (e) { return null; } })()`;

// Pure: canvases whose backing store does not follow the box (shape off by more than tol, or far too few pixels).
export function canvasFindings(list = [], where, { limits = MOUNT } = {}) {
  const out = [];
  for (const c of list || []) {
    if (!c.cw || !c.ch) continue;
    const bad = !c.bw || !c.bh ? 'has an empty backing store' : Math.abs((c.bw / c.bh) / (c.cw / c.ch) - 1) > limits.aspectTol ? `is drawn at ${c.bw}×${c.bh} into a ${c.cw}×${c.ch} box (stretched)` : c.bw < c.cw * limits.minRes ? `is drawn at ${c.bw}×${c.bh} into a ${c.cw}×${c.ch} box (blurred)` : null;
    if (bad) out.push({ rule: 'canvas-not-resized', detail: `${where}: canvas ${c.id} ${bad}. Size the renderer from the canvas box, not the window at load: observe the box (ResizeObserver) and on every change set the drawing buffer (renderer.setSize / canvas.width = box × devicePixelRatio), update the camera aspect and redraw; skip set-up while the box is 0×0 and run it when the box first gets a size` });
  }
  return out;
}

// Pure: the verdict from the measured numbers.
export function judgeMount({ direct, mounted, resized, canvases = {}, expectMotion = false }, { limits = MOUNT } = {}) {
  const findings = [];
  const content = Math.max(direct.ink, direct.detail);
  const shown = Math.max(mounted.ink, mounted.detail);
  if (content >= limits.minInk && shown < content * limits.blankShare) findings.push({ rule: 'hidden-mount-blank', detail: `loaded in a 0×0 frame and then shown, the first screen is mostly empty (${Math.round(shown * 100)}% covered against ${Math.round(content * 100)}% when opened directly). The page set itself up at zero size and never recovered: this is how a background tab, a preview frame or the rater's hidden side opens it. Start rendering only when the box has a size, re-run layout and canvas set-up on resize, and never measure the window once at load` });
  if (direct.diff !== null && direct.diff >= limits.moveLum && (mounted.diff ?? 0) < direct.diff * limits.frozenShare) findings.push({ rule: 'hidden-mount-frozen', detail: `opened directly the first screen moves (${direct.diff} mean change in 0.7s); loaded hidden and then shown it stands still (${mounted.diff ?? 0}). The animation loop never started or stopped while hidden: start it on first visibility (IntersectionObserver or a resize to a non-zero box), not only at load` });
  if (resized && content >= limits.minInk && Math.max(resized.ink, resized.detail) < content * limits.blankShare) findings.push({ rule: 'hidden-mount-blank', detail: `opened at the phone size and resized to the desktop size, the first screen is mostly empty (${Math.round(Math.max(resized.ink, resized.detail) * 100)}% against ${Math.round(content * 100)}%). Re-run layout and drawing on resize` });
  findings.push(...canvasFindings(canvases.mounted, 'after a hidden start', { limits }), ...canvasFindings(canvases.resized, 'after a resize from the phone size', { limits }));
  if (expectMotion && (direct.diff === null || direct.diff < limits.moveLum)) findings.push({ rule: 'no-early-motion', detail: `nothing on the first screen visibly moves around 2s after load (mean change ${direct.diff ?? 0}). On a motion, story or 3D page the motion is the point: it has to be running and visible within 2 s in plain Chrome (no GPU, motion allowed), or the rater sees a still page and calls it broken` });
  const seen = new Set();
  return findings.filter((f) => { const k = f.rule + f.detail.slice(0, 40); if (seen.has(k)) return false; seen.add(k); return true; });
}

function hostFor(target, { width, height }) {
  const url = toUrl(target);
  let frame;
  if (url.startsWith('file:')) {
    const path = fileURLToPath(url);
    let html = readFileSync(path, 'utf8');
    const base = `<base href="${pathToFileURL(dirname(path)).href}/">`;
    html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + base) : base + html;
    frame = `<iframe id="f" srcdoc="${html.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"></iframe>`;
  } else frame = `<iframe id="f" src="${url.replace(/"/g, '&quot;')}"></iframe>`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#fff}iframe{border:0;display:block;width:0;height:0}</style></head><body>${frame}</body></html>`;
}

async function frames(page, gapMs) {
  const a = (await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 70 })).data;
  await sleep(gapMs);
  const b = (await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 70 })).data;
  return [`data:image/jpeg;base64,${a}`, `data:image/jpeg;base64,${b}`];
}
const size = (page, w, h) => page.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
const motionOk = (page) => page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });

export async function measureMount(target, { width = 1440, height = 900, expectMotion = false, limits = MOUNT, out = null } = {}) {
  const url = toUrl(target);
  const tmp = mkdtempSync(join(tmpdir(), 'apollo-mount-'));
  const b = await launch();
  try {
    const stats = await b.newPage();
    const measure = (x, y) => stats.eval(STATS(x, y));
    // direct
    const p1 = await b.newPage(); await size(p1, width, height); await motionOk(p1);
    await p1.goto(url, { until: 'dom' }); await sleep(limits.shownMs);
    const d = await frames(p1, limits.gapMs);
    const direct = await measure(d[0], d[1]);
    await p1.close().catch(() => {});
    // hidden mount
    const host = join(tmp, 'host.html'); writeFileSync(host, hostFor(target, { width, height }));
    const p2 = await b.newPage(); await size(p2, width, height); await motionOk(p2);
    await p2.goto(pathToFileURL(host).href, { until: 'dom' }); await sleep(limits.hiddenMs);
    await p2.eval(`(() => { const f = document.getElementById('f'); f.style.width = '${width}px'; f.style.height = '${height}px'; return true; })()`);
    await sleep(limits.shownMs);
    const m = await frames(p2, limits.gapMs);
    const mounted = await measure(m[0], m[1]);
    const canvMounted = await p2.eval(CANVASES("document.getElementById('f').contentDocument", "document.getElementById('f').contentWindow"));
    await p2.close().catch(() => {});
    // resize from the phone size
    const p3 = await b.newPage(); await size(p3, 390, 844); await motionOk(p3);
    await p3.goto(url, { until: 'dom' }); await sleep(1500);
    await size(p3, width, height); await sleep(limits.shownMs);
    const r = await frames(p3, 50);
    const resized = await measure(r[0]);
    const canvResized = await p3.eval(CANVASES());
    await p3.close().catch(() => {});
    if (out) for (const [n, src] of [['direct', d[0]], ['mounted', m[0]], ['resized', r[0]]]) writeFileSync(join(out, `mount-${n}.jpg`), Buffer.from(src.split(',')[1], 'base64'));
    const canvases = { mounted: canvMounted, resized: canvResized };
    return { width, height, direct, mounted, resized, canvases, findings: judgeMount({ direct, mounted, resized, canvases, expectMotion }, { limits }) };
  } finally { await b.close(); rmSync(tmp, { recursive: true, force: true }); }
}

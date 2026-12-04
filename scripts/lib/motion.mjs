// Measure motion in a real browser: main-thread frame timing, an inventory of every running
// animation (properties, duration, easing), dial-based violations and a real-speed flipbook.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, toUrl, sleep, TargetError, timingSlack, medianBy } from './cdp.mjs';

const RECORDER = String.raw`(() => {
  const H = window.__heph = { deltas: [], anims: [], seen: new Set(), running: true };
  let last = performance.now();
  // Layout: after a trigger, the page position of every text and media element that was already in
  // view, sampled once a frame. A move made in one frame is a jump; a transitioned move spreads out.
  const sample = () => { const T = H.track; if (!T) return; for (const e of T) { if (!e.el.isConnected) { e.gone = true; continue; } const r = e.el.getBoundingClientRect(); if (!r.width && !r.height) { e.gone = true; continue; } const x = r.left + scrollX, y = r.top + scrollY; const p = e.path[e.path.length - 1]; if (Math.abs(p[0] - x) > 0.5 || Math.abs(p[1] - y) > 0.5) e.path.push([x, y]); else e.path.push(p); } };
  const tick = (t) => { H.deltas.push(t - last); last = t; sample(); if (H.running) requestAnimationFrame(tick); };
  requestAnimationFrame((t) => { last = t; requestAnimationFrame(tick); });
  const kebab = (s) => s.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
  const SKIP = new Set(['offset', 'easing', 'composite', 'computedOffset']);
  const poll = () => {
    for (const a of document.getAnimations()) {
      if (H.seen.has(a)) continue;
      H.seen.add(a);
      const eff = a.effect; if (!eff) continue;
      const kfs = eff.getKeyframes(); const timing = eff.getTiming();
      const props = [...new Set(kfs.flatMap((k) => Object.keys(k).filter((x) => !SKIP.has(x)).map(kebab)))];
      const target = eff.target; const host = target && target.closest ? target.closest('[data-motion]') : null;
      H.anims.push({
        name: a.animationName || a.transitionProperty || a.id || 'animation',
        properties: props,
        durationMs: typeof timing.duration === 'number' ? Math.round(timing.duration) : 0,
        delayMs: Math.round(timing.delay || 0),
        easing: timing.easing,
        keyframeEasings: kfs.map((k) => k.easing).filter(Boolean),
        transforms: kfs.map((k) => k.transform).filter(Boolean),
        exemption: host ? host.getAttribute('data-motion') : null,
      });
    }
  };
  H.poll = setInterval(poll, 50); poll();
  H.layout = () => {
    const T = H.track || []; const out = [];
    for (const e of T) {
      if (e.gone || e.path.length < 2) continue;
      let total = 0, max = 0;
      for (let i = 1; i < e.path.length; i++) { const d = Math.hypot(e.path[i][0] - e.path[i - 1][0], e.path[i][1] - e.path[i - 1][1]); total += d; if (d > max) max = d; }
      const dx = Math.round(e.path[e.path.length - 1][0] - e.path[0][0]), dy = Math.round(e.path[e.path.length - 1][1] - e.path[0][1]); const net = Math.hypot(dx, dy);
      if (total >= 1) out.push({ el: e.el, sel: e.sel, total: Math.round(total), max: Math.round(max), net: Math.round(net), dx, dy, frames: e.path.filter((p, i) => i && (p[0] !== e.path[i - 1][0] || p[1] !== e.path[i - 1][1])).length });
    }
    return out;
  };
  H.stop = () => { H.running = false; clearInterval(H.poll); poll(); const moves = H.layout(); const els = moves.map((m) => m.el); const moved = moves.map(({ el, ...m }) => ({ ...m, anc: els.flatMap((o, i) => (o !== el && o.contains(el) ? [i] : [])) })); return { deltas: H.deltas.slice(2), anims: H.anims, moves: moved, tracked: (H.track || []).length }; };
  H.baseline = () => {
    poll(); H.deltas = []; H.anims = [];
    const vh = innerHeight, vw = innerWidth; const track = [];
    const fixed = (el) => { for (let x = el; x && x !== document.body; x = x.parentElement) { const p = getComputedStyle(x).position; if (p === 'fixed' || p === 'sticky') return true; } return false; };
    for (const el of document.body.querySelectorAll('*')) {
      if (track.length >= 600) break;
      if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'BR'].includes(el.tagName) || el.closest('svg *')) continue;
      const media = el.matches('img, video, canvas, svg, picture');
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
      if (!media && !own) continue;
      const r = el.getBoundingClientRect(); if (r.width < 8 || r.height < 8 || r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) continue;
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || +cs.opacity < 0.05 || fixed(el)) continue;
      track.push({ el, sel: el.tagName.toLowerCase() + (el.id ? '#' + el.id : el.classList[0] ? '.' + el.classList[0] : ''), path: [[r.left + scrollX, r.top + scrollY]] });
    }
    H.track = track;
  };
  return true;
})()`;

// Content that changes place after a trigger should travel there (FLIP), not appear there. In blind
// round 5 the rater on a star projector: "if place is changed lower, I'd rather have an animation than
// just the jump". A jump: a pre-existing element moved 24px or more after the trigger and one frame
// carried 85% or more of it. Children that ride along with a jumping parent are reported once.
export const JUMP = { minPx: 24, oneFrame: 0.85 };
export function layoutJumps(moves = [], limits = JUMP) {
  const jumps = moves.map((m, i) => ({ ...m, i })).filter((m) => m.total >= limits.minPx && m.max / m.total >= limits.oneFrame);
  const idx = new Set(jumps.map((j) => j.i));
  const top = jumps.filter((j) => !(j.anc || []).some((a) => idx.has(a)));
  // Siblings that moved by the same vector moved together: one finding, with a count.
  const groups = new Map();
  for (const j of top) { const k = `${j.dx},${j.dy}`; if (groups.has(k)) groups.get(k).with++; else groups.set(k, { ...j, with: 0 }); }
  return [...groups.values()].map(({ i, anc, ...j }) => j);
}

const CALM_PROPS = new Set(['opacity', 'color', 'background-color', 'border-color', 'fill', 'stroke', 'box-shadow', 'transform', 'visibility']);
const isColourProp = (p) => p.endsWith('-color');

export function bezierOvershoots(easing) {
  const m = /cubic-bezier\(([^)]+)\)/.exec(easing || '');
  if (!m) return /^(spring|bounce)/.test(easing || '');
  const n = m[1].split(',').map(Number);
  return n[1] < 0 || n[1] > 1 || n[3] < 0 || n[3] > 1;
}

export function transformExtent(values) {
  let translate = 0; let scaleMin = 1; let scaleMax = 1;
  for (const v of values) {
    const mat = /matrix\(([^)]+)\)/.exec(v);
    if (mat) { const n = mat[1].split(',').map(Number); const sx = Math.hypot(n[0], n[1]); const sy = Math.hypot(n[2], n[3]); scaleMin = Math.min(scaleMin, sx, sy); scaleMax = Math.max(scaleMax, sx, sy); translate = Math.max(translate, Math.abs(n[4]), Math.abs(n[5])); continue; }
    for (const t of v.matchAll(/translate(?:X|Y|3d)?\(([^)]+)\)/g)) for (const part of t[1].split(',')) { const px = /(-?[\d.]+)px/.exec(part); if (px) translate = Math.max(translate, Math.abs(+px[1])); }
    for (const s of v.matchAll(/scale(?:X|Y)?\(([^)]+)\)/g)) for (const part of s[1].split(',')) { const x = parseFloat(part); if (!Number.isNaN(x)) { scaleMin = Math.min(scaleMin, x); scaleMax = Math.max(scaleMax, x); } }
  }
  return { translate, scaleMin, scaleMax };
}

// Per-keyframe axis scales, for telling a one-axis "draw" (an underline or bar growing along one
// axis) from a zoom. Handles matrix(), scale(), scaleX() and scaleY().
export function axisScales(values) {
  return values.map((v) => {
    const mat = /matrix\(([^)]+)\)/.exec(v);
    if (mat) { const n = mat[1].split(',').map(Number); return { sx: Math.hypot(n[0], n[1]), sy: Math.hypot(n[2], n[3]) }; }
    let sx = 1; let sy = 1;
    for (const m of v.matchAll(/scale(X|Y)?\(([^)]+)\)/g)) {
      const parts = m[2].split(',').map((x) => parseFloat(x));
      if (m[1] === 'X') sx *= parts[0];
      else if (m[1] === 'Y') sy *= parts[0];
      else { sx *= parts[0]; sy *= parts.length > 1 ? parts[1] : parts[0]; }
    }
    return { sx, sy };
  });
}

// A short reveal that grows along one axis from 0–1 while the other axis stays put. Calm allows it:
// it draws a line, it does not zoom content.
export function isOneAxisReveal(values) {
  const s = axisScales(values);
  if (s.length < 2) return false;
  const near1 = (x) => Math.abs(x - 1) <= 0.02;
  const grows = (k) => s.every((x) => x[k] >= 0 && x[k] <= 1.001) && Math.min(...s.map((x) => x[k])) < 0.95;
  return (s.every((x) => near1(x.sy)) && grows('sx')) || (s.every((x) => near1(x.sx)) && grows('sy'));
}

const SIZE_PROPS = new Set(['width', 'height', 'max-width', 'max-height', 'inline-size', 'block-size']);

export function violationsFor(anims, dial, { reducedMotion = false } = {}) {
  const v = [];
  const easingsOf = (a) => [a.easing, ...a.keyframeEasings];
  for (const a of anims) {
    const tag = `${a.name} (${a.properties.join(', ')}, ${a.durationMs}ms)`;
    const limit = a.exemption === 'opening' || a.exemption === 'reveal' ? 3000 : null;
    if (reducedMotion && a.properties.some((p) => ['transform', 'filter', 'backdrop-filter', 'clip-path', 'translate', 'scale', 'rotate'].includes(p))) v.push({ rule: 'reduced-motion-ignored', detail: `${tag} still moves under prefers-reduced-motion` });
    if (dial === 'showcase') continue;
    if (dial === 'still') {
      if (a.durationMs > 160) v.push({ rule: 'duration', detail: `${tag} exceeds 160ms (still)` });
      const bad = a.properties.filter((p) => p !== 'opacity' && !isColourProp(p) && p !== 'color');
      if (bad.length) v.push({ rule: 'property', detail: `${tag}: ${bad.join(', ')} not allowed at still` });
      continue;
    }
    if (easingsOf(a).some(bezierOvershoots)) v.push({ rule: 'overshoot', detail: `${tag} uses an overshoot curve` });
    if (dial === 'calm') {
      // Size properties are allowed for marked data reveals (bars growing); elsewhere they relayout every frame.
      const bad = a.properties.filter((p) => !CALM_PROPS.has(p) && !isColourProp(p) && !(a.exemption === 'reveal' && SIZE_PROPS.has(p)));
      if (bad.length) v.push({ rule: 'property', detail: `${tag}: ${bad.join(', ')} not allowed at calm${bad.some((p) => SIZE_PROPS.has(p)) ? ' (for a line or bar growing, use transform: scaleX/scaleY, or mark data arriving with data-motion="reveal")' : ''}` });
      if (a.properties.includes('transform')) {
        const t = transformExtent(a.transforms);
        // A FLIP (data-motion="place") carries content to where the layout already put it: any distance, still ≤240ms.
        if (t.translate > 8 && a.exemption !== 'place') v.push({ rule: 'translate', detail: `${tag} moves ${Math.round(t.translate)}px (calm allows ≤8px; content travelling to its new place after a layout change is marked data-motion="place")` });
        const draw = isOneAxisReveal(a.transforms);
        if (!draw && (t.scaleMin < 0.95 || t.scaleMax > 1.08)) v.push({ rule: 'scale', detail: `${tag} scales ${t.scaleMin.toFixed(2)}–${t.scaleMax.toFixed(2)} (calm allows 0.95–1.08, or a one-axis 0→1 reveal)` });
      }
      if (a.durationMs > (limit ?? 240)) v.push({ rule: 'duration', detail: `${tag} exceeds ${limit ?? 240}ms` });
    }
    if (dial === 'expressive' && a.durationMs > (limit ?? 600)) v.push({ rule: 'duration', detail: `${tag} exceeds ${limit ?? 600}ms` });
  }
  if (dial === 'calm' || dial === 'still') {
    const groups = new Map();
    for (const a of anims) if (a.exemption !== 'reveal') groups.set(a.name, [...(groups.get(a.name) || []), a.delayMs]);
    for (const [name, delays] of groups) {
      if (delays.length < 3) continue;
      const d = [...delays].sort((x, y) => x - y); const step = d[1] - d[0];
      if (step > 0 && d.every((x, i) => i === 0 || Math.abs(x - d[i - 1] - step) <= 5)) v.push({ rule: 'stagger', detail: `${name}: ${delays.length} items enter with a ${step}ms stagger (mark data reveals with data-motion="reveal")` });
    }
  }
  return v;
}

function flipbookHtml(frames) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Motion flipbook</title>
<style>
:root{--ground:#F4F4F5;--surface:#FFFFFF;--ink:#1A1C21;--muted:rgba(26,28,33,.6);--line:rgba(26,28,33,.1);--accent:#2F5BEA}
@media (prefers-color-scheme: dark){:root{--ground:#131517;--surface:#1C1E21;--ink:#ECEDEE;--muted:rgba(236,237,238,.6);--line:rgba(236,237,238,.12)}}
body{margin:0;background:var(--ground);color:var(--ink);font:14px/1.5 system-ui,sans-serif}
main{max-width:1100px;margin:0 auto;padding:24px 16px}
img{display:block;width:100%;height:auto;border-radius:12px;background:var(--surface)}
.bar{display:flex;gap:8px;align-items:center;margin-top:12px}
button{min-height:36px;padding:0 14px;border-radius:999px;border:1px solid var(--line);background:var(--surface);color:var(--ink);font:inherit;transition:background-color 140ms cubic-bezier(.22,1,.36,1)}
button[aria-pressed=true]{background:var(--accent);color:#fff;border-color:transparent}
button:active{transform:scale(.97)}
span{color:var(--muted);font-variant-numeric:tabular-nums}
</style></head><body><main><img id="f" alt="Recorded animation frame"><div class="bar">
<button id="play" type="button">Pause</button><button id="slow" type="button" aria-pressed="false">0.25×</button><span id="t"></span></div></main>
<script>
const FRAMES = ${JSON.stringify(frames)};
const img = document.getElementById('f'), t = document.getElementById('t');
let i = 0, playing = true, speed = 1, timer;
const show = () => { img.src = FRAMES[i].file; t.textContent = Math.round(FRAMES[i].ms) + ' ms · frame ' + (i + 1) + '/' + FRAMES.length; };
const step = () => { show(); const next = (i + 1) % FRAMES.length; const gap = next ? FRAMES[next].ms - FRAMES[i].ms : 800; i = next; if (playing) timer = setTimeout(step, Math.max(gap, 4) / speed); };
document.getElementById('play').onclick = (e) => { playing = !playing; e.target.textContent = playing ? 'Pause' : 'Play'; clearTimeout(timer); if (playing) step(); };
document.getElementById('slow').onclick = (e) => { speed = speed === 1 ? 0.25 : 1; e.target.setAttribute('aria-pressed', String(speed !== 1)); };
FRAMES.length ? step() : (t.textContent = 'No frames were captured: nothing changed on screen.');
</script></body></html>`;
}

async function trigger(page, tr) {
  if (!tr || tr.type === 'load') return;
  if (tr.type === 'eval') { await page.eval(tr.expr); return; }
  const box = await page.eval(`(() => { const el = document.querySelector(${JSON.stringify(tr.selector)}); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  if (!box) throw new TargetError(`trigger element not found: ${tr.selector}`);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x, y: box.y });
  if (tr.type === 'click') {
    await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: box.x, y: box.y, button: 'left', clickCount: 1 });
    await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: box.x, y: box.y, button: 'left', clickCount: 1 });
  }
}

const dbg = (...a) => { if (process.env.APOLLO_DEBUG) console.error(`[motion ${new Date().toISOString().slice(11, 23)}]`, ...a); };

// Frame timing is the one noisy part: when it fails, the run is repeated (up to `runs` in all, fresh
// browser each) and the median judged, with limits relaxed on a busy machine (cdp.mjs timingSlack).
// Everything else (easing, distances, layout jumps) comes from the first run.
export function droppedRule({ dropped, p95ms, animatingS }, slack = 1) {
  const allow = Math.ceil(Math.ceil(animatingS) * slack), p95 = Math.round(20 * slack);
  return dropped > allow || p95ms > p95 ? { rule: 'dropped-frames', detail: `${dropped} dropped frames, p95 ${p95ms}ms (allowed ≤${allow} dropped, p95 ≤${p95}ms${slack > 1 ? `; limits ×${slack} for a busy machine` : ''})` } : null;
}

export async function measureMotion(target, opts = {}) {
  const { runs = 3, slack: given } = opts;
  const machine = given ? { load: null, slack: given } : timingSlack();
  const first = await measureMotionOnce(target, opts);
  const timing = (r) => ({ dropped: r.frames.dropped, p95ms: r.frames.p95ms, animatingS: r.frames.animatingS });
  let pick = first; const all = [timing(first)];
  if (droppedRule(timing(first), machine.slack) && runs > 1) {
    const more = [first];
    for (let i = 1; i < runs; i++) more.push(await measureMotionOnce(target, { ...opts, outDir: join(opts.outDir, `run-${i + 1}`) }));
    all.splice(0, 1, ...more.map(timing));
    pick = medianBy(more, (r) => r.frames.dropped * 1000 + r.frames.p95ms);
  }
  const violations = first.violations.filter((v) => v.rule !== 'dropped-frames');
  const d = droppedRule(timing(pick), machine.slack); if (d) violations.push(d);
  return { ...first, frames: pick.frames, violations, timing: { runs: all.length, load: machine.load, slack: machine.slack, all } };
}

async function measureMotionOnce(target, { trigger: tr, durationMs = 2000, dial = 'calm', outDir, reducedMotion = false, width = 1280, height = 800, navTimeoutMs } = {}) {
  const url = toUrl(target);
  mkdirSync(outDir, { recursive: true });
  dbg('launch');
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reducedMotion ? 'reduce' : 'no-preference' }] });
    // The recorder and the screencast start before navigation, so load-time openings are captured from the first frame.
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: RECORDER });
    let frames = []; let t0 = null;
    const off = page.onEvent('Page.screencastFrame', ({ data, metadata, sessionId }) => {
      page.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
      const ts = metadata.timestamp * 1000; if (t0 === null) t0 = ts;
      const file = `frame-${String(frames.length).padStart(3, '0')}.jpg`;
      writeFileSync(join(outDir, file), Buffer.from(data, 'base64'));
      frames.push({ file, ms: ts - t0 });
    });
    dbg('screencast');
    await page.send('Page.startScreencast', { format: 'jpeg', quality: 80, everyNthFrame: 1 });
    dbg('goto');
    await page.goto(url, { timeoutMs: navTimeoutMs });
    if (tr && tr.type !== 'load') {
      await sleep(300);
      await page.eval('window.__heph.baseline()');
      frames = []; t0 = null;
    }
    dbg('trigger');
    await trigger(page, tr);
    dbg('wait');
    await sleep(durationMs);
    dbg('stop');
    const { deltas, anims, moves, tracked } = await page.eval('window.__heph.stop()');
    dbg('stopScreencast');
    await page.send('Page.stopScreencast');
    off();
    const sorted = [...deltas].sort((a, b) => a - b);
    const p95ms = sorted.length ? Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] * 10) / 10 : 0;
    const dropped = deltas.filter((d) => d > 25).length;
    const animatingS = Math.max(1, ...anims.map((a) => (a.delayMs + a.durationMs) / 1000));
    const violations = violationsFor(anims, dial, { reducedMotion });
    if (dropped > Math.ceil(animatingS) || p95ms > 20) violations.push({ rule: 'dropped-frames', detail: `${dropped} dropped frames, p95 ${p95ms}ms (allowed ≤${Math.ceil(animatingS)} dropped, p95 ≤20ms)` });
    // Under reduced motion an instant move is the right answer; a load has no "before" to move from.
    const jumps = tr && ['click', 'eval'].includes(tr.type) && !reducedMotion ? layoutJumps(moves) : [];
    const nJump = jumps.reduce((n, j) => n + 1 + j.with, 0);
    if (jumps.length) violations.push({ rule: 'layout-jump', detail: `${nJump} element${nJump > 1 ? 's' : ''} changed place in a single frame after the ${tr.type}: ${jumps.slice(0, 4).map((j) => `${j.sel}${j.with ? ` and ${j.with} more` : ''} jumped ${j.net}px`).join(', ')}. Content that changes place animates there (FLIP: measure, invert with a transform, play to zero; 200–300ms, ease-out), unless the user asked for reduced motion (motion-standard.md)` });
    const flipbook = join(outDir, 'flipbook.html');
    writeFileSync(flipbook, flipbookHtml(frames));
    dbg('page.close');
    await page.close();
    dbg('done');
    return { frames: { count: deltas.length, dropped, p95ms, animatingS }, layout: { tracked, moved: moves.length, jumps }, animations: anims.map(({ transforms, keyframeEasings, ...a }) => a), violations, flipbook };
  } finally { dbg('browser.close'); await browser.close(); dbg('closed'); }
}

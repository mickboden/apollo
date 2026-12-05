#!/usr/bin/env node
// The blind judge's eyes: what a person sees when they open, scroll and use a page, as contact sheets.
//
//   node evals/judge-look.mjs <file|url> --out <dir> [--sizes desktop,laptop,phone] [--steps 10] [--no-opening]
//   node evals/judge-look.mjs <file|url> --out <dir> --do <steps.json> [--sizes phone] [--tag task]
//   node evals/judge-look.mjs <file|url> --out <dir> --stretches [--tag t]   one sheet per [data-stretch] section (skeletons)
//   add --fast to force fast mode, --no-fast to keep full detail on a WebGL page
//
// Per size (desktop 1440×900, laptop 1024×768, phone 390×844):
//   opening  viewport frames at 0, 0.3, 0.7, 1.2, 2, 3.5 and 5 s after load (is there an opening, does it jump, is it blank)
//   scroll   viewport frames scrolled top to bottom in --steps steps, scrolled gently so scroll motion fires
//            (pinned and fixed layers show, which a full-page capture misses)
//   sheet    <out>/<tag>-<size>.png: the opening row and the scroll frames in one image, numbered
//   controls <out>/<tag>-<size>-controls.json: visible buttons, links and inputs with their text (what to click)
// --do runs a task: a JSON list of steps, a frame after each, one sheet per size:
//   {"click": "Book seats"}        click the visible control whose text contains this (or a CSS selector: {"click": "css:#go"})
//   {"type": ["css:input[name=q]", "kayak"]}   type into a field
//   {"scroll": 1200} or {"scroll": "Prices"}   scroll to a y or to the element with that text
//   {"wait": 800}  {"shot": "after picking a night"}   {"key": "Enter"}
//   {"drag": ["css:.knob", "css:.slot-3"]} or {"drag": ["Before", [300, 0]]}   press on the first, move in 12 steps to
//            the second element's centre (or by [dx, dy] px), release: sliders, before/after handles, carousels,
//            3D orbit. Mouse events at desktop sizes, touch events at phone (touch emulation is on there)
// Prints a line per sheet; the judge opens the PNGs. Errors thrown by the page are listed in the controls file.
// --fast (automatic when the page draws WebGL and Chrome renders it in software, SwiftShader: a 3D page then
// took minutes per size): renders at half the pixels (same CSS layout, deviceScaleFactor 0.5), four opening
// frames, at most 6 scroll steps and shorter waits. --no-fast turns the automatic switch off.
// Sheets are capped at about 7000 px tall: frames shrink to fit rather than produce an image too big to read.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { parseArgs } from '../scripts/lib/args.mjs';
import { launch, sleep, toUrl } from '../scripts/lib/cdp.mjs';
import { composeSheet } from './lib/shoot.mjs';

export const SIZES = { desktop: { width: 1440, height: 900 }, laptop: { width: 1024, height: 768 }, phone: { width: 390, height: 844, mobile: true } };
export const OPENING_MS = [0, 300, 700, 1200, 2000, 3500, 5000];
export const FAST = { scale: 0.5, openingMs: [0, 700, 2000, 5000], maxSteps: 6, subSteps: 3, subWaitMs: 80, settleMs: 450 };
export const SHEET_MAX_H = 7000;
// Records whether the page asks for a WebGL context (installed before any page script runs).
const WEBGL_HOOK = `(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { if (/webgl/i.test(String(t))) window.__jlWebgl = true; return g.call(this, t, ...a); };
  if (window.OffscreenCanvas) { const o = OffscreenCanvas.prototype.getContext; OffscreenCanvas.prototype.getContext = function (t, ...a) { if (/webgl/i.test(String(t))) window.__jlWebgl = true; return o.call(this, t, ...a); }; } })()`;
const RENDERER = `(() => { try { const gl = document.createElement('canvas').getContext('webgl'); if (!gl) return 'none'; const d = gl.getExtension('WEBGL_debug_renderer_info'); return String(d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); } catch { return 'none'; } })()`;
export const isSoftwareGl = (renderer) => /swiftshader|llvmpipe|software|softpipe/i.test(String(renderer || ''));
// Frame width for a sheet so it stays under maxH: rows × (frame height + caption) per group.
export function sheetFrameWidth({ w, cols, vp, groups, maxH = SHEET_MAX_H }) {
  const est = (fw) => 40 + groups.reduce((s, n) => s + 30 + Math.ceil(n / cols) * (Math.round((fw * vp.height) / vp.width) + 26), 0);
  let fw = w; while (fw > 160 && est(fw) > maxH) fw -= 10;
  return fw;
}
const CLICKABLE = 'button,a[href],[role=button],[role=tab],[role=option],[role=radio],[role=checkbox],input,select,textarea,summary,label,[onclick],[tabindex]:not([tabindex="-1"])';

// Find a visible element by "css:<selector>" or by its text (shortest visible match wins); returns its centre.
const FIND = (q, { scroll = true } = {}) => `(() => { const q = ${JSON.stringify(q)};
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 2 && r.height > 2 && s.visibility !== 'hidden' && s.opacity !== '0'; };
  let el = null;
  if (q.startsWith('css:')) el = [...document.querySelectorAll(q.slice(4))].find(vis) || document.querySelector(q.slice(4));
  else { const t = q.toLowerCase(); const all = [...document.querySelectorAll(${JSON.stringify(CLICKABLE)} + ',li,div,span,p,h1,h2,h3,h4')].filter((e) => vis(e) && (e.innerText || e.value || e.getAttribute('aria-label') || '').toLowerCase().includes(t));
    const txt = (e) => (e.innerText || e.value || e.getAttribute('aria-label') || '').trim().toLowerCase();
    all.sort((a, b) => (txt(a) === t ? 0 : 1) - (txt(b) === t ? 0 : 1) || (a.matches(${JSON.stringify(CLICKABLE)}) ? 0 : 1) - (b.matches(${JSON.stringify(CLICKABLE)}) ? 0 : 1) || (a.innerText || '').length - (b.innerText || '').length); el = all[0] || null; }
  if (!el) return null; if (${scroll}) el.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, tag: el.tagName.toLowerCase(), text: (el.innerText || el.value || el.getAttribute('aria-label') || '').trim().slice(0, 60) }; })()`;

const CONTROLS = `(() => { const out = []; for (const e of document.querySelectorAll(${JSON.stringify(CLICKABLE)})) { const r = e.getBoundingClientRect(); const s = getComputedStyle(e);
  if (r.width < 3 || r.height < 3 || s.visibility === 'hidden' || s.display === 'none') continue;
  const text = (e.innerText || e.value || e.getAttribute('aria-label') || e.getAttribute('placeholder') || e.getAttribute('title') || '').replace(/\\s+/g, ' ').trim().slice(0, 60);
  out.push({ tag: e.tagName.toLowerCase(), text, y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height) }); if (out.length >= 80) break; } return out; })()`;

async function setSize(page, vp, scale = 1) {
  await page.send('Emulation.setDeviceMetricsOverride', { width: vp.width, height: vp.height, deviceScaleFactor: scale, mobile: !!vp.mobile });
  if (vp.mobile) await page.send('Emulation.setTouchEmulationEnabled', { enabled: true }).catch(() => {});
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
}
async function shot(page) { const { data } = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 60 }); return `data:image/jpeg;base64,${data}`; }
async function click(page, x, y) {
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
}

// Drag: the points from press to release (start, steps between, end), rounded to CSS px. Pure, for tests.
export function dragPath(from, to, steps = 12) {
  const out = []; for (let i = 0; i <= steps; i++) { const t = i / steps; out.push({ x: Math.round(from.x + (to.x - from.x) * t), y: Math.round(from.y + (to.y - from.y) * t) }); }
  return out;
}
// Press, move, release, with mouse events or (touch: true) touch events. Pointer events follow from either.
export async function drag(page, from, to, { touch = false, steps = 12, stepMs = 16 } = {}) {
  const path = dragPath(from, to, steps);
  if (touch) {
    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [path[0]] });
    for (const p of path.slice(1)) { await page.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [p] }); await sleep(stepMs); }
    await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    return path;
  }
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...path[0], button: 'none' });
  await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...path[0], button: 'left', buttons: 1, clickCount: 1 });
  for (const p of path.slice(1)) { await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...p, button: 'left', buttons: 1 }); await sleep(stepMs); }
  await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...path[path.length - 1], button: 'left', buttons: 0, clickCount: 1 });
  return path;
}
// A drag step: find the start (scrolled into view), then the end without scrolling, or an offset.
export async function dragStep(page, [fromQ, toQ], { touch = false } = {}) {
  const f = await page.eval(FIND(fromQ)); if (!f) return `drag from "${fromQ}": NOT FOUND`;
  await sleep(150);
  let to;
  if (Array.isArray(toQ)) to = { x: f.x + Number(toQ[0] || 0), y: f.y + Number(toQ[1] || 0) };
  else { const t = await page.eval(FIND(toQ, { scroll: false })); if (!t) return `drag to "${toQ}": NOT FOUND`; to = t; }
  await drag(page, f, to, { touch });
  return `drag ${f.tag} "${f.text}" to ${Array.isArray(toQ) ? `${toQ[0]},${toQ[1]}` : `"${to.text || toQ}"`}`;
}

async function open(browser, url, vp, scale = 1) {
  const page = await browser.newPage();
  const errors = [];
  page.onEvent('Runtime.exceptionThrown', (p) => errors.push(p.exceptionDetails?.exception?.description?.split('\n')[0] || p.exceptionDetails?.text));
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: WEBGL_HOOK }).catch(() => {});
  await setSize(page, vp, scale);
  const t0 = Date.now();
  await page.goto(url, { until: 'dom', timeoutMs: 45000 }).catch(() => {});
  return { page, errors, t0 };
}

// One sheet: rows of frames with captions, screenshotted as one PNG (no image library needed).
async function sheet(browser, frames, path, { title, vp }) {
  const cols = vp.mobile ? 7 : vp.width >= 1440 ? 4 : 5;
  const w = sheetFrameWidth({ w: vp.mobile ? 260 : vp.width >= 1440 ? 470 : 400, cols, vp, groups: frames.map((g) => g.items.length) });
  const html = `<!doctype html><meta charset=utf-8><style>body{margin:0;background:#2a2a28;color:#eee;font:13px system-ui;padding:12px}h1{font-size:15px;margin:0 0 10px}h2{font-size:12px;margin:14px 0 6px;color:#bbb;font-weight:500}.g{display:grid;grid-template-columns:repeat(${cols},${w}px);gap:8px}figure{margin:0}img{width:${w}px;display:block;border:1px solid #555}figcaption{font-size:11px;color:#aaa;padding:2px 0}</style><h1>${title}</h1>${frames.map((g) => `<h2>${g.label}</h2><div class=g>${g.items.map((f) => `<figure><img src="${f.src}"><figcaption>${f.cap}</figcaption></figure>`).join('')}</div>`).join('')}`;
  const tmp = join(tmpdir(), `judge-look-${process.pid}-${Date.now()}.html`); writeFileSync(tmp, html);
  return composeSheet(browser, tmp, path, { width: cols * (w + 8) + 24 });
}

// fast: true, false or 'auto' (on once the page asks for WebGL and Chrome's WebGL is software).
export async function look(target, { out, sizes = ['desktop', 'laptop', 'phone'], steps = 10, opening = true, task = null, tag = 'look', fast = 'auto' } = {}) {
  mkdirSync(out, { recursive: true });
  const url = toUrl(target); const browser = await launch(); const done = [];
  let on = fast === true; let software = null;
  try {
    for (const size of sizes) {
      const vp = SIZES[size]; if (!vp) throw new Error(`unknown size ${size} (desktop, laptop, phone)`);
      const { page, errors, t0 } = await open(browser, url, vp, on ? FAST.scale : 1); const groups = [];
      // Decide once: does the page draw WebGL, and is Chrome's WebGL software? Then the rest goes fast.
      const decide = async () => {
        if (on || fast !== 'auto') return;
        if (software === null) software = isSoftwareGl(await page.eval(RENDERER).catch(() => ''));
        if (software && await page.eval('!!window.__jlWebgl').catch(() => false)) { on = true; console.log(`fast mode: WebGL in software rendering; half-resolution frames, fewer steps (${size} on)`); await setSize(page, vp, FAST.scale); }
      };
      try {
        if (task) {
          await sleep(1500); await decide(); const items = [{ src: await shot(page), cap: '0 · loaded' }]; let n = 0;
          for (const st of task) {
            n++; let cap = '';
            if (st.click) { const f = await page.eval(FIND(st.click)); if (!f) cap = `click "${st.click}": NOT FOUND`; else { await sleep(150); await click(page, f.x, f.y); cap = `click ${f.tag} "${f.text}"`; } await sleep(st.after ?? 700); }
            else if (st.type) { const f = await page.eval(FIND(st.type[0])); if (f) { await click(page, f.x, f.y); await page.send('Input.insertText', { text: String(st.type[1]) }); cap = `type "${st.type[1]}"`; } else cap = `type into "${st.type[0]}": NOT FOUND`; await sleep(400); }
            else if (st.key) { for (const type of ['keyDown', 'keyUp']) await page.send('Input.dispatchKeyEvent', { type, key: st.key, ...(st.key === 'Enter' && { code: 'Enter', windowsVirtualKeyCode: 13, text: type === 'keyDown' ? '\r' : undefined }) }); cap = `key ${st.key}`; await sleep(500); }
            else if (st.scroll != null) { if (typeof st.scroll === 'number') await page.eval(`scrollTo({top:${st.scroll},behavior:'instant'})`); else await page.eval(FIND(st.scroll)); cap = `scroll ${st.scroll}`; await sleep(700); }
            else if (st.drag) { cap = await dragStep(page, st.drag, { touch: !!vp.mobile }); await sleep(st.after ?? 600); }
            else if (st.wait) { await sleep(st.wait); cap = `wait ${st.wait}`; }
            if (!(st.wait && !st.shot)) items.push({ src: await shot(page), cap: `${n} · ${st.shot || cap}` });
          }
          groups.push({ label: 'Task, a frame after each step', items });
        } else {
          if (opening) {
            const items = [];
            for (const ms of (on ? FAST.openingMs : OPENING_MS)) { const wait = t0 + ms - Date.now(); if (wait > 0) await sleep(wait); items.push({ src: await shot(page), cap: `${(ms / 1000).toFixed(1)} s` }); }
            groups.push({ label: 'Opening (viewport, time after load)', items });
          } else await sleep(on ? 900 : 1500);
          await decide();
          const H = await page.eval('Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0) - innerHeight');
          const items = []; let prev = 0; const n = H > 8 ? (on ? Math.min(steps, FAST.maxSteps) : steps) : 0;
          const sub = on ? FAST.subSteps : 6;
          for (let i = 0; i <= n; i++) {
            const y = n ? Math.round((H * i) / n) : 0;
            for (let k = 1; k <= sub; k++) { await page.eval(`window.scrollTo({top:${Math.round(prev + ((y - prev) * k) / sub)},behavior:'instant'})`); await sleep(on ? FAST.subWaitMs : 110); }
            prev = y; await sleep(on ? FAST.settleMs : 800);
            const src = await shot(page);
            if (items.length && items.at(-1).src === src) items.at(-1).cap += `, same at ${y}`; else items.push({ src, cap: `${i} · y ${y} of ${Math.max(0, H)} (${H > 0 ? Math.round((y / H) * 100) : 100}%)` });
          }
          groups.push({ label: H > 8 ? `Scroll, top to bottom (page ${H + vp.height}px tall)` : 'No page scroll (one screen; inner panels may scroll)', items });
          await page.eval(`scrollTo({top:0,behavior:'instant'})`); await sleep(300);
          writeFileSync(join(out, `${tag}-${size}-controls.json`), `${JSON.stringify({ size, pageHeight: H + vp.height, errors, controls: await page.eval(CONTROLS) }, null, 2)}\n`);
        }
        const p = join(out, `${tag}-${size}.png`);
        await sheet(browser, groups, p, { title: `${tag} · ${size} ${vp.width}×${vp.height}${on ? ' · fast (half-resolution frames)' : ''}`, vp });
        done.push(p); console.log(`${p}${errors.length ? `  (page errors: ${errors.length})` : ''}`);
      } finally { await page.close?.().catch(() => {}); }
    }
  } finally { await browser.close(); }
  return done;
}

// Stretch sheets for whole-page skeletons: one sheet per [data-stretch] section with its frames at 1440, 1024 and 390,
// scrolled into place gently from above (so scroll reveals fire), up to 3 viewport frames per stretch and size, so a
// judge scores every stretch of the page on its own, not only the hero. Writes <out>/<tag>-stretch-<id>.png.
export async function stretchLook(target, { out, tag = 'look', sizes = ['desktop', 'laptop', 'phone'], maxFrames = 3 } = {}) {
  mkdirSync(out, { recursive: true });
  const url = toUrl(target); const browser = await launch(); const per = new Map(); const order = [];
  try {
    for (const size of sizes) {
      const vp = SIZES[size]; const { page } = await open(browser, url, vp, 1);
      try {
        await sleep(1800);
        const list = await page.eval(`[...document.querySelectorAll('[data-stretch]')].map((e) => { const r = e.getBoundingClientRect(); return { id: e.dataset.stretch, top: Math.round(r.top + scrollY), h: Math.round(r.height) }; })`);
        let prev = 0;
        for (const st of list) {
          if (!order.includes(st.id)) order.push(st.id);
          const items = []; const n = Math.max(1, Math.min(maxFrames, Math.ceil(st.h / vp.height)));
          for (let i = 0; i < n; i++) {
            const y = Math.max(0, st.top + Math.round(i * Math.max(0, st.h - vp.height) / Math.max(1, n - 1)));
            for (let k = 1; k <= 6; k++) { await page.eval(`window.scrollTo({top:${Math.round(prev + ((y - prev) * k) / 6)},behavior:'instant'})`); await sleep(90); }
            prev = y; await sleep(850);
            items.push({ src: await shot(page), cap: `${size} ${vp.width} · ${st.id} ${i + 1}/${n} (y ${y}, stretch ${st.h}px)` });
          }
          if (!per.has(st.id)) per.set(st.id, []);
          per.get(st.id).push({ label: `${size} ${vp.width}×${vp.height}`, items, vp });
        }
      } finally { await page.close?.().catch(() => {}); }
    }
    const done = [];
    for (const id of order) {
      const groups = per.get(id); const p = join(out, `${tag}-stretch-${id}.png`);
      // one sheet, the three sizes as rows; frame widths fixed per size so a phone frame stays readable
      const w = { 1440: 520, 1024: 420, 390: 220 };
      const html = `<!doctype html><meta charset=utf-8><style>body{margin:0;background:#2a2a28;color:#eee;font:13px system-ui;padding:12px}h1{font-size:15px;margin:0 0 10px}h2{font-size:12px;margin:14px 0 6px;color:#bbb;font-weight:500}.g{display:flex;gap:8px;align-items:flex-start}figure{margin:0}img{display:block;border:1px solid #555}figcaption{font-size:11px;color:#aaa;padding:2px 0}</style><h1>${tag} · stretch ${id}</h1>${groups.map((g) => `<h2>${g.label}</h2><div class=g>${g.items.map((f) => `<figure><img src="${f.src}" style="width:${w[g.vp.width]}px"><figcaption>${f.cap}</figcaption></figure>`).join('')}</div>`).join('')}`;
      const tmp = join(tmpdir(), `stretch-look-${process.pid}-${Date.now()}.html`); writeFileSync(tmp, html);
      await composeSheet(browser, tmp, p, { width: 24 + 3 * 528 }); done.push(p); console.log(p);
    }
    if (!order.length) console.log('no [data-stretch] sections found');
    return done;
  } finally { await browser.close(); }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { flags, positionals: [target] } = parseArgs(process.argv.slice(2), { string: ['out', 'sizes', 'steps', 'do', 'tag'], boolean: ['no-opening', 'fast', 'no-fast', 'stretches'] });
  if (target && flags.out && flags.stretches) { stretchLook(target, { out: resolve(flags.out), tag: flags.tag || 'look' }).catch((e) => { console.error(e.message); process.exit(1); }); } else {
  if (!target || !flags.out) { console.error('Usage: node evals/judge-look.mjs <file|url> --out <dir> [--sizes desktop,laptop,phone] [--steps 10] [--no-opening] [--do steps.json] [--tag t] [--fast | --no-fast]'); process.exit(2); }
  const task = flags.do ? JSON.parse(readFileSync(resolve(flags.do), 'utf8')) : null;
  look(target, { out: resolve(flags.out), sizes: (flags.sizes || (task ? 'phone,desktop' : 'desktop,laptop,phone')).split(','), steps: Number(flags.steps || 10), opening: !flags['no-opening'], task, tag: flags.tag || (task ? 'task' : 'look'), fast: flags.fast ? true : flags['no-fast'] ? false : 'auto' })
    .catch((e) => { console.error(e.message); process.exit(1); });
}
}

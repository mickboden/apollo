// Walk the core task as a flow, the way a person would on a phone: tap by tap, each step
// visible, reachable and doing something. A polished screen whose main task can't be walked fails.
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, toUrl, sleep, TargetError } from './cdp.mjs';

export const PHONE = { width: 390, height: 844 };
export const MIN_TOUCH = 44; // iOS 44pt, Android 48dp: below this a phone target is too small to hit reliably
const ACTIONS = new Set(['click', 'tap', 'type', 'select']);

// Steps come as objects ({do, target, label, primary, text}) or shorthand strings: "click #book", "expect .done".
export function parseStep(s, i) {
  if (typeof s === 'string') {
    const m = s.trim().match(/^(click|tap|type|select|expect)\s+(.+?)(?:\s+=\s+(.+))?$/i);
    if (!m) throw new TargetError(`step ${i + 1} "${s}": write it as "click <selector>", "type <selector> = <text>" or "expect <selector>"`);
    s = { do: m[1].toLowerCase(), target: m[2], ...(m[3] !== undefined && { text: m[3] }) };
  }
  if (!s || typeof s !== 'object') throw new TargetError(`step ${i + 1} is not an object`);
  const kind = String(s.do || (s.expect ? 'expect' : '')).toLowerCase();
  const target = s.target || s.expect;
  if (!ACTIONS.has(kind) && kind !== 'expect') throw new TargetError(`step ${i + 1}: "do" must be click, type, select or expect`);
  if (!target || typeof target !== 'string') throw new TargetError(`step ${i + 1}: missing a target selector`);
  return { do: kind === 'tap' ? 'click' : kind, target, label: s.label || `${kind} ${target}`, primary: !!s.primary, ...(s.text !== undefined && { text: String(s.text) }) };
}

export function loadFlowSpec(path) {
  let raw;
  try { raw = JSON.parse(readFileSync(path, 'utf8')); } catch (e) { throw new TargetError(`could not read the flow file ${path}: ${e.message}`); }
  const spec = Array.isArray(raw) ? { steps: raw } : raw;
  if (!Array.isArray(spec.steps) || !spec.steps.length) throw new TargetError('the flow file needs a non-empty "steps" list');
  return { task: spec.task || 'core task', width: spec.width, app: spec.app, maxTaps: spec.maxTaps, steps: spec.steps.map(parseStep) };
}

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'step';

// In-page helpers, installed once per document.
const HELPERS = String.raw`(() => {
  if (window.__apolloFlow) return true;
  // Count short pending timers, so the walk can wait for a step's delayed effect to land before the next tap.
  const live = new Set(); const st = window.setTimeout, ct = window.clearTimeout;
  window.setTimeout = function (fn, ms, ...a) { if ((+ms || 0) > 3000 || typeof fn !== 'function') return st.call(window, fn, ms, ...a); const id = st.call(window, () => { live.delete(id); fn(...a); }, ms); live.add(id); return id; };
  window.clearTimeout = function (id) { live.delete(id); return ct.call(window, id); };
  const pending = () => live.size;
  const visible = (el) => { if (!el) return false; const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const pinned = (el) => { for (let x = el; x && x !== document.body; x = x.parentElement) { const p = getComputedStyle(x).position; if (p === 'fixed' || p === 'sticky') return true; } return false; };
  const name = (el) => (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || '').trim().replace(/\s+/g, ' ');
  // Scroll counts: a tap that jumps to a section has an effect.
  const scrolls = () => [scrollX, scrollY, ...[...document.querySelectorAll('body *')].filter((e) => e.scrollTop || e.scrollLeft).map((e) => e.scrollTop + ',' + e.scrollLeft)].join(';');
  const sig = () => location.href + '|' + scrolls() + '|' + document.body.innerHTML.length + '|' + (() => { let h = 0; const s = document.body.innerHTML; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; })() + '|' + [...document.querySelectorAll('input,select,textarea')].map((e) => e.type === 'checkbox' || e.type === 'radio' ? e.checked : e.value).join(',');
  const info = (selector) => {
    const el = document.querySelector(selector);
    if (!el) return { found: false };
    const r = el.getBoundingClientRect();
    return { found: true, visible: visible(el), pinned: pinned(el), rect: { x: r.left, y: r.top, w: r.width, h: r.height }, pageTop: r.top + scrollY, vw: document.documentElement.clientWidth, vh: innerHeight, name: name(el).slice(0, 60) };
  };
  const hitOk = (selector) => {
    const el = document.querySelector(selector); const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!top && (top === el || el.contains(top) || top.contains(el) && top.tagName === 'LABEL');
  };
  const tabBar = () => {
    const vw = document.documentElement.clientWidth, vh = innerHeight;
    const cands = [...document.body.querySelectorAll('*')].filter((el) => { if (!pinned(el)) return false; if (!visible(el)) return false; const r = el.getBoundingClientRect(); return r.bottom >= vh - 4 && r.top >= vh * 0.7 && r.width >= vw * 0.85; });
    let best = null;
    for (const bar of cands) {
      const items = [...bar.querySelectorAll('a[href], button, [role=tab], [role=link], [role=button]')].filter((x) => visible(x) && !(x.parentElement && x.parentElement.closest('a[href], button, [role=tab], [role=link], [role=button]') && bar.contains(x.parentElement.closest('a[href], button, [role=tab], [role=link], [role=button]'))));
      const xs = new Set(items.map((x) => Math.round(x.getBoundingClientRect().left / 8)));
      const ys = items.map((x) => { const r = x.getBoundingClientRect(); return r.top + r.height / 2; });
      const row = xs.size === items.length && Math.max(...ys) - Math.min(...ys) <= 12;
      const c = { items: items.map((x) => ({ name: name(x).slice(0, 30), w: Math.round(x.getBoundingClientRect().width), h: Math.round(x.getBoundingClientRect().height) })), row };
      if (items.length >= 3 && items.length <= 6 && row && (!best || items.length > best.items.length)) best = c;
    }
    return best;
  };
  window.__apolloFlow = { info, sig, hitOk, tabBar, pending };
  return true;
})()`;

async function waitForTarget(page, selector, timeoutMs) {
  const start = Date.now();
  let last = { found: false };
  while (Date.now() - start < timeoutMs) {
    await page.eval(HELPERS);
    last = await page.eval(`window.__apolloFlow.info(${JSON.stringify(selector)})`);
    if (last.found && last.visible) return last;
    await sleep(100);
  }
  return last;
}

export async function walkFlow(target, { steps, task = 'core task', width = PHONE.width, height = PHONE.height, app = false, maxTaps, outDir, browser, settleMs = 450, waitMs = 3000, navTimeoutMs = 30000 } = {}) {
  const url = toUrl(target);
  const parsed = steps.map((s, i) => (s && s.do && s.target && s.label !== undefined ? s : parseStep(s, i)));
  mkdirSync(outDir, { recursive: true });
  const own = !browser;
  const b = browser || await launch();
  const findings = []; const walked = []; let tabBar = null; let completed = false;
  const add = (rule, step, detail) => findings.push({ rule, step: step ? step.n : 0, label: step ? step.label : task, detail });
  try {
    const page = await b.newPage();
    await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: width < 600 });
    await page.goto(url, { timeoutMs: navTimeoutMs });
    await sleep(settleMs);
    await page.eval(HELPERS);
    const startShot = join(outDir, 'step-00-start.png');
    await page.screenshot(startShot, { captureBeyondViewport: false });
    if (app) {
      tabBar = await page.eval('window.__apolloFlow.tabBar()');
      if (!tabBar) add('no-tab-bar', null, `no bottom tab bar at ${width}px: a phone app needs a pinned bar at the bottom edge with 3–5 labelled destinations`);
      else {
        const unnamed = tabBar.items.filter((i) => !i.name);
        if (unnamed.length) add('tab-bar-unlabelled', null, `${unnamed.length} tab bar item(s) have no label or aria-label`);
        const small = tabBar.items.filter((i) => i.w < MIN_TOUCH || i.h < MIN_TOUCH);
        if (small.length) add('small-target', null, `tab bar items under ${MIN_TOUCH}px: ${small.map((i) => `${i.name || '?'} ${i.w}×${i.h}`).join(', ')}`);
      }
    }
    let n = 0; let firstAction = true; let broken = false;
    for (const s of parsed) {
      n++;
      const step = { ...s, n };
      const at = await waitForTarget(page, s.target, waitMs);
      if (!at.found || !at.visible) {
        add(s.do === 'expect' ? 'expect-missing' : 'missing-step', step, at.found ? `${s.target} exists but is not visible` : `${s.target} is not on the page`);
        walked.push({ ...step, ok: false });
        broken = true; break;
      }
      if (s.do === 'expect') {
        const shot = join(outDir, `step-${String(n).padStart(2, '0')}-${slug(s.label)}.png`);
        await page.screenshot(shot, { captureBeyondViewport: false });
        walked.push({ ...step, ok: true, shot });
        continue;
      }
      const inView = at.rect.y >= 0 && at.rect.y + at.rect.h <= at.vh;
      if (firstAction && at.pageTop > at.vh * 1.5) add('buried-start', step, `the task starts ${Math.round(at.pageTop)}px down the page (${(at.pageTop / at.vh).toFixed(1)} screens): the core task should start on the first screen`);
      firstAction = false;
      if (s.primary) {
        const cy = at.rect.y + at.rect.h / 2;
        if (!inView) add('out-of-reach', step, `primary action ${s.target} is off screen at this step (y ${Math.round(at.rect.y)} of ${at.vh}); pin it in the thumb zone`);
        else if (cy < at.vh * 0.5) add('out-of-reach', step, `primary action ${s.target} sits in the top half (centre y ${Math.round(cy)} of ${at.vh}); move it to the thumb zone, the lower half, ideally pinned`);
      }
      if (at.rect.w < MIN_TOUCH || at.rect.h < MIN_TOUCH) add('small-target', step, `${s.target} is ${Math.round(at.rect.w)}×${Math.round(at.rect.h)}px; touch targets need ${MIN_TOUCH}px`);
      // Off screen, or its centre past a side edge (a card in a horizontal rail): bring it in, as a swipe would.
      const cx = at.rect.x + at.rect.w / 2;
      if (!inView || cx < 0 || cx > at.vw) {
        await page.eval(`document.querySelector(${JSON.stringify(s.target)}).scrollIntoView({block:'center',inline:'center',behavior:'instant'})`);
        await sleep(250);
      }
      // Let the previous step finish (timers, smooth scrolls), so its late effect isn't credited to this tap.
      let before = await page.eval('window.__apolloFlow.sig()');
      for (let t = 0; t < 2500; t += 200) { await sleep(200); const again = await page.eval('window.__apolloFlow.sig()'); const busy = await page.eval('window.__apolloFlow.pending()'); if (again === before && !busy) break; before = again; }
      const hit = await page.eval(`window.__apolloFlow.hitOk(${JSON.stringify(s.target)})`);
      if (!hit) { add('covered', step, `something else sits on top of ${s.target}, so a tap there doesn't reach it`); walked.push({ ...step, ok: false }); broken = true; break; }
      const r = await page.eval(`(() => { const r = document.querySelector(${JSON.stringify(s.target)}).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
      if (s.do === 'click') {
        if (width < 600) {
          await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r.x, y: r.y }] });
          await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        } else {
          await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: r.x, y: r.y, button: 'left', clickCount: 1 });
          await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r.x, y: r.y, button: 'left', clickCount: 1 });
        }
      } else if (s.do === 'type') {
        await page.eval(`document.querySelector(${JSON.stringify(s.target)}).focus()`);
        await page.send('Input.insertText', { text: s.text ?? '' });
      } else if (s.do === 'select') {
        await page.eval(`(() => { const el = document.querySelector(${JSON.stringify(s.target)}); el.value = ${JSON.stringify(s.text ?? '')}; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); })()`);
      }
      await sleep(settleMs);
      await page.eval(HELPERS); // a navigation drops the helpers
      let after = await page.eval('window.__apolloFlow.sig()');
      // A slow response (a hold, a fetch) still belongs to this tap: give it up to 1.5s more.
      for (let t = 0; after === before && t < 1500; t += 150) { await sleep(150); after = await page.eval('window.__apolloFlow.sig()'); }
      const shot = join(outDir, `step-${String(n).padStart(2, '0')}-${slug(s.label)}.png`);
      await page.screenshot(shot, { captureBeyondViewport: false });
      if (after === before) { add('no-effect', step, `${s.do} on ${s.target} changed nothing on the page: the step is a dead end`); walked.push({ ...step, ok: false, shot }); broken = true; break; }
      walked.push({ ...step, ok: true, shot, name: at.name });
    }
    completed = !broken;
    const taps = parsed.filter((s) => s.do !== 'expect').length;
    if (maxTaps && taps > maxTaps) add('too-many-steps', null, `the task takes ${taps} actions; the agreed maximum is ${maxTaps}`);
    if (!parsed.some((s) => s.do === 'expect')) add('no-outcome', null, 'the flow never checks its outcome: end it with an "expect" step on the confirmation or result');
    await page.close();
  } finally { if (own) await b.close(); }
  return { task, width, height, app, completed, steps: walked, tabBar, findings };
}

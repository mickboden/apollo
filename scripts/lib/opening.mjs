// Opening smoothness: are the first two seconds of a showcase page smooth?
// Round 6's synth page (r6-04) was the round's best Apollo page and still lost points for being "a
// little laggy in the opening": shader compiles, geometry and audio set-up landed on the main thread
// while the ring was drawing in. The first two seconds are the page's first impression; a stall there
// reads as cheap however good the rest is.
//   Recorded from the first script on the page: every animation frame (rAF timestamps) and every long
//   task (PerformanceObserver 'longtask', main-thread work over 50ms) in the window after first paint.
//   Fails `opening-jank` when the window has too much blocking time, one long freeze, or too many
//   dropped frames.
import { launch, toUrl, sleep, timingSlack } from './cdp.mjs';

// windowMs: the opening window from first paint; blockingMs: total blocking time (each long task's
// time over 50ms) allowed in it; freezeMs: the longest single frame gap allowed; dropShare: share of
// expected frames that may be missing (a frame gap over 1.5 frames counts the missing ones).
// cpu/dpr: the device the opening is budgeted for, a mid laptop with a retina screen (CPU slowed 4×,
// device pixel ratio 2). On a fast sandbox at 1× every page passes; the rater's laptop is not that.
export const OPENING = { windowMs: 2000, blockingMs: 150, freezeMs: 120, dropShare: 0.15, frameMs: 1000 / 60, cpu: 4, dpr: 2 };

const RECORDER = String.raw`(() => {
  const rec = window.__apolloOpening = { frames: [], tasks: [], paint: null };
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) rec.tasks.push({ start: e.startTime, dur: e.duration }); }).observe({ type: 'longtask', buffered: true }); } catch (e) {}
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (rec.paint === null || e.startTime < rec.paint) rec.paint = e.startTime; }).observe({ type: 'paint', buffered: true }); } catch (e) {}
  // The page's own frame work: every rAF callback it registers is timed, summed per frame.
  rec.work = []; const raf = window.requestAnimationFrame.bind(window); let cur = null;
  window.requestAnimationFrame = (cb) => raf((t) => { if (!cur || cur.t !== t) { cur = { t, ms: 0 }; rec.work.push(cur); } const s = performance.now(); try { cb(t); } finally { cur.ms += performance.now() - s; } });
  const tick = (t) => { rec.frames.push(t); if (t < 6000) raf(tick); };
  raf(tick);
})()`;

// Pure: frames are rAF timestamps (ms since navigation), tasks long tasks, paint the first paint.
export function judgeOpening({ frames = [], tasks = [], paint = null }, { limits = OPENING } = {}) {
  const start = paint ?? frames[0] ?? 0; const end = start + limits.windowMs;
  const fr = frames.filter((t) => t >= start && t <= end);
  let freeze = 0, missing = 0;
  for (let i = 1; i < fr.length; i++) { const gap = fr[i] - fr[i - 1]; freeze = Math.max(freeze, gap); if (gap > limits.frameMs * 1.5) missing += Math.round(gap / limits.frameMs) - 1; }
  if (fr.length) { const tail = end - fr[fr.length - 1]; if (tail > limits.frameMs * 1.5) { freeze = Math.max(freeze, tail); missing += Math.round(tail / limits.frameMs) - 1; } }
  const expected = Math.round(limits.windowMs / limits.frameMs);
  const inWin = tasks.filter((t) => t.start + t.dur >= start && t.start <= end);
  const blocking = Math.round(inWin.reduce((a, t) => a + Math.max(0, Math.min(t.start + t.dur, end) - Math.max(t.start, start) - 50), 0));
  const longest = Math.round(Math.max(0, ...inWin.map((t) => t.dur)));
  const dropShare = +(missing / expected).toFixed(2);
  const m = { start: Math.round(start), frames: fr.length, expected, freezeMs: Math.round(freeze), dropShare, blockingMs: blocking, longTasks: inWin.length, longestTaskMs: longest };
  const why = [];
  if (blocking > limits.blockingMs) why.push(`${blocking}ms of main-thread blocking in ${inWin.length} long task${inWin.length === 1 ? '' : 's'} (longest ${longest}ms; allowed ${limits.blockingMs}ms)`);
  if (freeze > limits.freezeMs) why.push(`a ${Math.round(freeze)}ms freeze (allowed ${limits.freezeMs}ms)`);
  if (dropShare > limits.dropShare) why.push(`${Math.round(dropShare * 100)}% of frames dropped (allowed ${Math.round(limits.dropShare * 100)}%)`);
  const findings = why.length ? [{ rule: 'opening-jank', detail: `the first ${limits.windowMs / 1000}s after first paint stutter: ${why.join('; ')}. Do the heavy set-up before the first frame or after the opening settles: compile shaders and build geometry behind a still poster frame, defer audio set-up to the first gesture, split long loops across frames, and start the opening animation only once the page is idle (three-d.md, "A smooth opening")` }] : [];
  return { ...m, findings };
}

// Runs `runs` times (fresh browser each) and keeps the median by blocking time: a sandbox can stall once.
// On a busy machine (load per CPU over 0.75, see cdp.mjs timingSlack) the blocking, freeze and drop limits
// are relaxed by the load factor, and the result says so: the stall may be the sandbox, not the page.
export function slackLimits(limits, slack) {
  if (!(slack > 1)) return limits;
  return { ...limits, blockingMs: Math.round(limits.blockingMs * slack), freezeMs: Math.round(limits.freezeMs * slack), dropShare: +Math.min(0.6, limits.dropShare * slack).toFixed(2) };
}

export async function measureOpening(target, { width = 1440, height = 900, runs = 3, cpu = OPENING.cpu, dpr = OPENING.dpr, waitMs = 3500, navTimeoutMs, limits: base = OPENING, slack: given } = {}) {
  const machine = given ? { load: null, slack: given } : timingSlack();
  const limits = slackLimits(base, machine.slack);
  const results = [];
  for (let i = 0; i < runs; i++) {
    const b = await launch();
    try {
      const page = await b.newPage();
      await page.send('Page.bringToFront').catch(() => {});
      await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile: width < 600 });
      if (cpu > 1) await page.send('Emulation.setCPUThrottlingRate', { rate: cpu });
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
      await page.send('Page.addScriptToEvaluateOnNewDocument', { source: RECORDER });
      await page.goto(toUrl(target), { timeoutMs: navTimeoutMs, until: 'dom' });
      await sleep(waitMs);
      const rec = await page.eval('JSON.parse(JSON.stringify(window.__apolloOpening || {}))');
      results.push(judgeOpening(rec, { limits }));
    } finally { await b.close(); }
  }
  results.sort((a, b) => a.blockingMs - b.blockingMs || a.dropShare - b.dropShare);
  const median = results[Math.floor(results.length / 2)];
  return { width, cpu, dpr, runs: results.length, load: machine.load, slack: machine.slack, ...median, all: results.map(({ findings, ...r }) => r) };
}

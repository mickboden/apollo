import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { measureMotion } from '../motion.mjs';
import { measureOpening } from '../opening.mjs';
import { TargetError, ChromeError } from '../cdp.mjs';
import { loadContext, normaliseDial } from '../profiles.mjs';
import { parseArgs } from '../args.mjs';
import { defaultOut } from '../outdir.mjs';

export async function run(argv) {
  const { flags, positionals } = parseArgs(argv, { string: ['click', 'hover', 'eval', 'ms', 'project', 'out', 'dial', 'cpu', 'dpr', 'runs'], boolean: ['reduced', 'json', 'opening'] });
  if (!positionals[0]) { console.error('Usage: motion <url|file> [--click sel|--hover sel|--eval js] [--ms 2000] [--reduced] [--dial calm] [--project dir] [--json] | motion <url|file> --opening [--cpu 4] [--dpr 2] [--runs 3]'); return 2; }
  if (flags.opening) return opening(positionals[0], flags);
  const trigger = flags.click ? { type: 'click', selector: flags.click } : flags.hover ? { type: 'hover', selector: flags.hover } : flags.eval ? { type: 'eval', expr: flags.eval } : { type: 'load' };
  // The dial: --dial or the project's, normalised (cinematic, journey, scroll story → showcase). An
  // unknown value stops the run instead of falling back to calm.
  let dial;
  if (flags.dial) {
    const n = normaliseDial('motion', flags.dial);
    if (n.error) { console.error(`motion not run: ${n.error}`); return 2; }
    dial = n.value;
  } else {
    const ctx = loadContext({ projectDir: flags.project || process.cwd() });
    if (ctx.errors.length) { console.error(`motion not run: ${ctx.errors.join('; ')}`); return 2; }
    dial = ctx.dials.motion;
  }
  try {
    const outDir = defaultOut('motion', { out: flags.out, project: flags.project });
    const r = await measureMotion(positionals[0], { trigger, dial, durationMs: Number(flags.ms || 2000), reducedMotion: !!flags.reduced, outDir });
    // Saved next to the flipbook so critic-motion reuses this measurement instead of measuring again.
    writeFileSync(join(outDir, 'motion.json'), JSON.stringify({ target: positionals[0], trigger, reduced: !!flags.reduced, at: new Date().toISOString(), dial, ...r }, null, 2));
    if (flags.json) console.log(JSON.stringify({ dial, ...r }, null, 2));
    else {
      console.log(`motion @${dial}: ${r.animations.length} animations, ${r.frames.dropped} dropped frames, p95 ${r.frames.p95ms}ms${r.timing && r.timing.runs > 1 ? ` (median of ${r.timing.runs} runs)` : ''}${r.timing && r.timing.slack > 1 ? ` · busy machine (load ${r.timing.load}/CPU), timing limits ×${r.timing.slack}` : ''}`);
      for (const a of r.animations) console.log(`  · ${a.name}: ${a.properties.join(', ')} ${a.durationMs}ms ${a.easing}${a.exemption ? ` [${a.exemption}]` : ''}`);
      console.log(r.violations.length ? r.violations.map((v) => `FAIL ${v.rule}: ${v.detail}`).join('\n') : 'motion: no violations');
      console.log(`flipbook: ${r.flipbook}`);
    }
    return r.violations.length ? 1 : 0;
  } catch (e) {
    if (e instanceof TargetError || e instanceof ChromeError) { console.error(`motion not run: ${e.message}`); return 2; }
    throw e;
  }
}

// The first two seconds on a mid laptop (CPU 4× slower, DPR 2), median of three fresh loads: fails
// `opening-jank` on blocking time, a freeze or dropped frames (three-d.md, "A smooth opening").
async function opening(target, flags) {
  try {
    const r = await measureOpening(target, { cpu: Number(flags.cpu || 4), dpr: Number(flags.dpr || 2), runs: Number(flags.runs || 3) });
    if (flags.json) console.log(JSON.stringify(r, null, 2));
    else {
      console.log(`opening @${r.width} (CPU ${r.cpu}× slower, DPR ${r.dpr}, median of ${r.runs}): ${r.frames}/${r.expected} frames in the first 2s, ${Math.round(r.dropShare * 100)}% dropped, longest freeze ${r.freezeMs}ms, ${r.blockingMs}ms blocking in ${r.longTasks} long tasks${r.slack > 1 ? ` · busy machine (load ${r.load}/CPU), limits ×${r.slack}` : ''}`);
      console.log(r.findings.length ? r.findings.map((f) => `FAIL ${f.rule}: ${f.detail}`).join('\n') : 'opening: smooth');
    }
    return r.findings.length ? 1 : 0;
  } catch (e) {
    if (e instanceof TargetError || e instanceof ChromeError) { console.error(`motion --opening not run: ${e.message}`); return 2; }
    throw e;
  }
}

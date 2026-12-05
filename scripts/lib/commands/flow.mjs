import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { walkFlow, loadFlowSpec, PHONE } from '../flow.mjs';
import { TargetError, ChromeError } from '../cdp.mjs';
import { parseArgs } from '../args.mjs';
import { defaultOut } from '../outdir.mjs';

const USAGE = 'Usage: flow <url|file> --steps <flow.json> [--width 390] [--app] [--max-taps n] [--out dir] [--json]';

export async function run(argv) {
  const { flags, positionals } = parseArgs(argv, { string: ['steps', 'width', 'height', 'max-taps', 'out', 'project'], boolean: ['app', 'json'] });
  if (!positionals[0] || !flags.steps) { console.error(USAGE); return 2; }
  try {
    const spec = loadFlowSpec(flags.steps);
    const outDir = defaultOut('flow', { out: flags.out, project: flags.project });
    const r = await walkFlow(positionals[0], {
      outDir,
      task: spec.task,
      steps: spec.steps,
      width: Number(flags.width || spec.width || PHONE.width),
      height: Number(flags.height || PHONE.height),
      app: !!(flags.app || spec.app),
      maxTaps: Number(flags['max-taps'] || spec.maxTaps || 0) || undefined,
    });
    // Saved next to the step screenshots so critics reuse the walk instead of walking it again.
    writeFileSync(join(outDir, 'flow.json'), JSON.stringify({ target: positionals[0], at: new Date().toISOString(), ...r }, null, 2));
    if (flags.json) console.log(JSON.stringify(r, null, 2));
    else {
      console.log(`flow "${r.task}" @${r.width}: ${r.steps.filter((s) => s.ok).length}/${spec.steps.length} steps walked${r.completed ? '' : ' (stopped)'}${r.app ? `, tab bar: ${r.tabBar ? r.tabBar.items.map((i) => i.name || '?').join(' · ') : 'none'}` : ''}`);
      for (const s of r.steps) console.log(`  ${s.ok ? '✓' : '✗'} ${s.n}. ${s.label}${s.primary ? ' [primary]' : ''}`);
      console.log(r.findings.length ? r.findings.map((f) => `FAIL ${f.rule}${f.step ? ` @step ${f.step}` : ''}: ${f.detail}`).join('\n') : 'flow: the core task walks end to end');
      console.log(`shots: ${outDir}`);
    }
    return r.findings.length ? 1 : 0;
  } catch (e) {
    if (e instanceof TargetError || e instanceof ChromeError) { console.error(`flow not run: ${e.message}`); return 2; }
    throw e;
  }
}

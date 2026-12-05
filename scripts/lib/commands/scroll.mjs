import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { scrubScroll, SIZES } from '../scroll.mjs';
import { TargetError, ChromeError } from '../cdp.mjs';
import { parseArgs } from '../args.mjs';
import { defaultOut } from '../outdir.mjs';

const USAGE = `Usage: scroll <url|file> [--samples 16] [--sizes ${SIZES.map((s) => s.name).join(',')}] [--out dir] [--project dir] [--fast | --full] [--json]
  A WebGL page runs 10 samples at desktop and phone (software GL makes the full scrub slow and flaky); --fast does
  8 at desktop and phone on any page; --full, --samples or --sizes run the whole scrub.`;

export async function run(argv) {
  const { flags, positionals } = parseArgs(argv, { string: ['samples', 'sizes', 'out', 'settle', 'project'], boolean: ['json', 'fast', 'full'] });
  if (!positionals[0]) { console.error(USAGE); return 2; }
  const names = flags.sizes ? flags.sizes.split(',').map((s) => s.trim()) : SIZES.map((s) => s.name);
  const sizes = SIZES.filter((s) => names.includes(s.name));
  if (!sizes.length) { console.error(`scroll: unknown --sizes "${flags.sizes}"\n${USAGE}`); return 2; }
  const samples = flags.samples ? Number(flags.samples) : 16;
  if (!(samples >= 2 && samples <= 60)) { console.error('scroll: --samples is a number from 2 to 60'); return 2; }
  try {
    const outDir = defaultOut('scroll', { out: flags.out, project: flags.project });
    const r = await scrubScroll(positionals[0], { outDir, samples, sizes, fast: !!flags.fast && !flags.full, auto: !(flags.full || flags.samples || flags.sizes), ...(flags.settle && { settleMs: Number(flags.settle) }) });
    // Saved next to the frames and contact sheets so critic-motion and critic-bar reuse the scrub.
    writeFileSync(join(outDir, 'scroll.json'), JSON.stringify({ at: new Date().toISOString(), ...r }, null, 2));
    if (flags.json) console.log(JSON.stringify(r, null, 2));
    else {
      if (r.reduced) console.log(`NOTE ${r.reduced}`);
      for (const v of r.views) {
        const layers = v.layers.length ? v.layers.map((l) => `${l.selector}${l.pinned ? ` (${l.pinned})` : ''}`).join(', ') : 'no animated layers found';
        console.log(`scroll @${v.size} ${v.width}×${v.height}: ${v.samples} frames over ${v.maxScroll}px; layers: ${layers}; sheet: ${join(outDir, `sheet-${v.size}.html`)}`);
      }
      console.log(r.findings.length ? r.findings.map((f) => `FAIL ${f.rule} @${f.size} ${f.at}: ${f.detail}`).join('\n') : 'scroll: every frame holds at every size');
    }
    return r.findings.length ? 1 : 0;
  } catch (e) {
    if (e instanceof TargetError || e instanceof ChromeError) { console.error(`scroll not run: ${e.message}`); return 2; }
    throw e;
  }
}

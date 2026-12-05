import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { measureFinish, LIMITS } from '../finish.mjs';
import { TargetError, ChromeError } from '../cdp.mjs';
import { parseArgs } from '../args.mjs';
import { defaultOut } from '../outdir.mjs';

const USAGE = 'Usage: finish <url|file> [--widths 1440,390] [--out dir] [--json]';

export async function run(argv) {
  const { flags, positionals } = parseArgs(argv, { string: ['widths', 'out', 'project'], boolean: ['json'] });
  if (!positionals[0]) { console.error(USAGE); return 2; }
  const widths = flags.widths ? flags.widths.split(',').map(Number).filter((w) => w >= 240) : undefined;
  if (widths && !widths.length) { console.error(`finish: --widths takes pixel widths, for example 1440,390\n${USAGE}`); return 2; }
  try {
    const outDir = defaultOut('finish', { out: flags.out, project: flags.project });
    const r = await measureFinish(positionals[0], { outDir, ...(widths && { widths }) });
    writeFileSync(join(outDir, 'finish.json'), JSON.stringify({ target: positionals[0], at: new Date().toISOString(), limits: LIMITS, ...r }, null, 2));
    if (flags.json) console.log(JSON.stringify(r, null, 2));
    else {
      for (const v of r.views) console.log(`finish @${v.width}: ${Object.keys(v.radii).length} radii, ${v.shadows.length} shadows, ${v.rhythm.length} sections, ${v.nearMisses.length} near-miss edges, ${Object.keys(v.sizes).length} type sizes, ${v.images.length} images, ${v.states.hover + v.states.focus + v.states.active} state rules, ${v.strokes.length} type groups photographed${v.strokes.some((x) => x.hair) ? ` (most hairline: ${[...v.strokes].sort((a, b) => (b.hair || 0) - (a.hair || 0)).slice(0, 1).map((x) => `${x.family} ${x.weight} ${x.size}px ${Math.round(x.hair * 100)}%`)[0]})` : ''}`);
      console.log(r.findings.length ? r.findings.map((f) => `FAIL ${f.rule} @${f.width}: ${f.detail}`).join('\n') : 'finish: consistent at every width');
    }
    return r.findings.length ? 1 : 0;
  } catch (e) {
    if (e instanceof TargetError || e instanceof ChromeError) { console.error(`finish not run: ${e.message}`); return 2; }
    throw e;
  }
}

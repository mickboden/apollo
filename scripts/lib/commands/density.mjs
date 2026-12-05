import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { measureDensity, resolveType, LIMITS } from '../density.mjs';
import { TargetError, ChromeError } from '../cdp.mjs';
import { parseArgs } from '../args.mjs';
import { defaultOut } from '../outdir.mjs';

const USAGE = `Usage: density <url|file> --type <${Object.keys(LIMITS).join('|')}> [--widths 1440,390] [--out dir] [--json]`;

export async function run(argv) {
  const { flags, positionals } = parseArgs(argv, { string: ['type', 'widths', 'out', 'project'], boolean: ['json'] });
  if (!positionals[0]) { console.error(USAGE); return 2; }
  if (flags.type && !resolveType(flags.type)) { console.error(`density: unknown type "${flags.type}"\n${USAGE}`); return 2; }
  try {
    const outDir = defaultOut('density', { out: flags.out, project: flags.project });
    const r = await measureDensity(positionals[0], { type: flags.type, outDir, ...(flags.widths && { widths: flags.widths.split(',').map(Number).filter(Boolean) }) });
    // Saved next to the fold screenshots so critics reuse the numbers.
    writeFileSync(join(outDir, 'density.json'), JSON.stringify({ target: positionals[0], at: new Date().toISOString(), ...r }, null, 2));
    if (flags.json) console.log(JSON.stringify(r, null, 2));
    else {
      if (!r.type) console.log('density: no --type given, so only the type, colour, motion and measure checks ran (no fold or page budget)');
      for (const v of r.views) console.log(`density @${v.width}${r.type ? ` (${r.type})` : ''}: ${v.fold} items in the first screen, ${v.pageItems} on the page (${v.screens} screens), ${v.sizes.length} type sizes, ${v.families.length} typefaces, colour families ${v.signalFamilies.join('/') || 'none'}${v.ambient.animations.length + v.ambient.moved.length ? ', moves on its own' : ''}`);
      const fails = r.findings.filter((f) => !f.rule.endsWith('-note'));
      for (const f of r.findings.filter((x) => x.rule.endsWith('-note'))) console.log(`note ${f.rule} @${f.width}: ${f.detail}`);
      console.log(fails.length ? fails.map((f) => `FAIL ${f.rule} @${f.width}: ${f.detail}`).join('\n') : 'density: within budget');
    }
    return r.findings.some((f) => !f.rule.endsWith('-note')) ? 1 : 0;
  } catch (e) {
    if (e instanceof TargetError || e instanceof ChromeError) { console.error(`density not run: ${e.message}`); return 2; }
    throw e;
  }
}

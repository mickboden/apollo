import { statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { compareVersions, judgeLift, MIN_LIFT } from '../change.mjs';
import { readSkeleton, compareSkeletons, RESKIN } from '../structure.mjs';
import { TargetError, ChromeError } from '../cdp.mjs';
import { parseArgs } from '../args.mjs';

const USAGE = `Usage: change <before file|folder> <after file|folder> [--weak] [--min ${MIN_LIFT}] [--structure] [--json]
  --structure renders both and compares their skeletons (section kinds in order); keeping ${Math.round(RESKIN * 100)}% or more of the before's is a reskin`;

// A folder renders through its index.html; a URL or file as given.
const renderable = (p) => { if (/^https?:/.test(p)) return p; try { if (statSync(p).isDirectory()) { const i = join(p, 'index.html'); if (existsSync(i)) return i; throw new TargetError(`--structure needs a page to render: no index.html in ${p}`); } } catch (e) { if (e instanceof TargetError) throw e; } return p; };

export async function run(argv) {
  const { flags, positionals } = parseArgs(argv, { string: ['min'], boolean: ['weak', 'json', 'structure'] });
  if (positionals.length < 2) { console.error(USAGE); return 2; }
  try {
    const remote = positionals.some((p) => /^https?:/.test(p));
    if (remote && !flags.structure) { console.error('change: URLs need --structure (the statement diff reads files)'); return 2; }
    const r = remote ? null : compareVersions(positionals[0], positionals[1]);
    const min = flags.min !== undefined ? Number(flags.min) : MIN_LIFT;
    if (!(min >= 0 && min <= 1)) { console.error('change: --min is a share between 0 and 1'); return 2; }
    const findings = r ? judgeLift(r, { weak: !!flags.weak, min }) : [];
    let structure = null;
    if (flags.structure) {
      const before = await readSkeleton(renderable(positionals[0]));
      const after = await readSkeleton(renderable(positionals[1]));
      structure = compareSkeletons(before, after);
      findings.push(...structure.findings);
    }
    if (flags.json) console.log(JSON.stringify({ ...(r || {}), weak: !!flags.weak, min, ...(structure && { structure }), findings }, null, 2));
    else {
      if (r) console.log(`change: ${Math.round(r.share * 100)}% of statements changed (${r.statementsBefore} → ${r.statementsAfter} statements, ${r.bytesBefore} → ${r.bytesAfter} bytes${r.files > 1 ? `, ${r.files} files` : ''})`);
      if (structure) console.log(`change: skeleton ${structure.before.join(' · ') || '(no middle sections)'} → ${structure.after.join(' · ') || '(no middle sections)'}; ${Math.round(structure.share * 100)}% of the before's sections kept in order`);
      if (r && !flags.weak) console.log('change: start page not marked weak (--weak), so no lift is required');
      console.log(findings.length ? findings.map((f) => `FAIL ${f.rule}: ${f.detail}`).join('\n') : flags.weak || flags.structure ? 'change: the page was lifted, not patched or reskinned' : '');
    }
    return findings.length ? 1 : 0;
  } catch (e) {
    if (e instanceof TargetError || e instanceof ChromeError) { console.error(`change not run: ${e.message}`); return 2; }
    throw e;
  }
}

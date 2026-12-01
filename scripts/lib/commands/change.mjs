import { compareVersions, judgeLift, MIN_LIFT } from '../change.mjs';
import { TargetError } from '../cdp.mjs';
import { parseArgs } from '../args.mjs';

const USAGE = `Usage: change <before file|folder> <after file|folder> [--weak] [--min ${MIN_LIFT}] [--json]`;

export async function run(argv) {
  const { flags, positionals } = parseArgs(argv, { string: ['min'], boolean: ['weak', 'json'] });
  if (positionals.length < 2) { console.error(USAGE); return 2; }
  try {
    const r = compareVersions(positionals[0], positionals[1]);
    const min = flags.min !== undefined ? Number(flags.min) : MIN_LIFT;
    if (!(min >= 0 && min <= 1)) { console.error('change: --min is a share between 0 and 1'); return 2; }
    const findings = judgeLift(r, { weak: !!flags.weak, min });
    if (flags.json) console.log(JSON.stringify({ ...r, weak: !!flags.weak, min, findings }, null, 2));
    else {
      console.log(`change: ${Math.round(r.share * 100)}% of statements changed (${r.statementsBefore} → ${r.statementsAfter} statements, ${r.bytesBefore} → ${r.bytesAfter} bytes${r.files > 1 ? `, ${r.files} files` : ''})`);
      if (!flags.weak) console.log('change: start page not marked weak (--weak), so no lift is required');
      console.log(findings.length ? findings.map((f) => `FAIL ${f.rule}: ${f.detail}`).join('\n') : flags.weak ? 'change: the page was lifted, not patched' : '');
    }
    return findings.length ? 1 : 0;
  } catch (e) {
    if (e instanceof TargetError) { console.error(`change not run: ${e.message}`); return 2; }
    throw e;
  }
}

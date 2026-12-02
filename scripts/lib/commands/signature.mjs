import { readSignature, missingMark } from '../signature.mjs';
import { TargetError, ChromeError } from '../cdp.mjs';
import { parseArgs } from '../args.mjs';

const USAGE = 'Usage: signature <url|file> [--sel "css"] [--width 1440] [--json]';

// The ownable move at hero scale (first-screen.md, "Signature at hero scale"): the build marks it
// data-signature (or pass --sel); fails `timid-signature` when its largest instance on the first
// screen is under a tenth of the viewport. The mark is required by the build contract (contract.md,
// rule 9), so with no --sel a page with nothing marked data-signature fails `missing-signature-mark`
// (exit 1) instead of skipping the check. An explicit --sel that matches nothing is not run (exit 2).
export async function run(argv) {
  const { flags, positionals } = parseArgs(argv, { string: ['sel', 'width'], boolean: ['json'] });
  if (!positionals[0]) { console.error(USAGE); return 2; }
  try {
    const width = Number(flags.width || 1440);
    const r = await readSignature(positionals[0], { width, height: width < 600 ? 844 : 900, sel: flags.sel || '[data-signature]' });
    if (!r.found && !flags.sel) r.findings = [missingMark()];
    if (flags.json) { console.log(JSON.stringify(r, null, 2)); return r.findings.length ? 1 : r.found ? 0 : 2; }
    if (!r.found && !flags.sel) { console.log(`signature @${r.width}: nothing marked data-signature\nFAIL ${r.findings[0].rule}: ${r.findings[0].detail}`); return 1; }
    if (!r.found) { console.error(`signature not run: nothing matches ${r.sel}. Mark the ownable move data-signature in the build, or pass --sel`); return 2; }
    const l = r.largest;
    console.log(`signature @${r.width}: ${r.count} instance${r.count === 1 ? '' : 's'} of ${r.sel}; largest ${l ? `${l.sel} ${l.w}×${l.h}, ${Math.round(l.area * 100)}% of the first screen` : 'not shown'}`);
    console.log(r.findings.length ? r.findings.map((f) => `FAIL ${f.rule}: ${f.detail}`).join('\n') : 'signature: the ownable move opens the page at hero scale');
    return r.findings.length ? 1 : 0;
  } catch (e) {
    if (e instanceof TargetError || e instanceof ChromeError) { console.error(`signature not run: ${e.message}`); return 2; }
    throw e;
  }
}

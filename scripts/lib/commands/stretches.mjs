import { parseArgs } from '../args.mjs';
import { recordStretches, STRETCH_PASS, ProgressError } from '../progress.mjs';

const USAGE = `Usage:
  stretches record --file <page.html> --stretch "name (source)=1440/1024/390: flaw" [--stretch ...] [--project <dir>]
     every stretch of the page, the first screen included, scored on its own at 1440, 1024 and 390 by a fresh-context
     judge (agents/judge.md, Stretches mode; brief from judge-brief --mode stretches). source = the skeleton or rated
     section it came from (or "own"). The page passes only when every stretch is ${STRETCH_PASS}+ at every size; one under
     ${STRETCH_PASS} is rebuilt from stock (the skeleton's own section or patterns pick --section) or cut, never overridden.
     Exit 1 while a stretch is under ${STRETCH_PASS}.`;

export async function run(argv) {
  const [sub, ...rest] = argv;
  let flags;
  try { ({ flags } = parseArgs(rest, { string: ['project', 'file'], multi: ['stretch'] })); }
  catch (e) { console.error(`${e.message}\n\n${USAGE}`); return 2; }
  const dir = flags.project || process.cwd();
  try {
    if (sub === 'record') {
      const r = recordStretches(dir, { file: flags.file, stretches: flags.stretch || [] });
      for (const x of r.weak) console.log(`FAIL stretch-under-${STRETCH_PASS}: ${x.name} ${x.scores[1440]}/${x.scores[1024]}/${x.scores[390]}: ${x.flaw} (rebuild it from stock: the skeleton's own section or patterns pick --section "<what it does>"; or cut it)`);
      console.log(r.weak.length ? `stretches round ${r.round}: weakest ${r.weakest}; the page does not pass until every stretch is ${STRETCH_PASS}+ at 1440, 1024 and 390` : `PASS stretches round ${r.round}: every stretch ${STRETCH_PASS}+ at 1440, 1024 and 390 (weakest ${r.weakest})`);
      return r.weak.length ? 1 : 0;
    }
    console.error(USAGE); return 2;
  } catch (e) {
    if (e instanceof ProgressError) { console.error(`stretches: ${e.message}`); return 2; }
    throw e;
  }
}

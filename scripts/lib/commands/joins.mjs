import { parseArgs } from '../args.mjs';
import { recordJoins, JOIN_PASS, JOIN_FLOOR, ProgressError } from '../progress.mjs';

const USAGE = `Usage:
  joins record --file <page.html> --stretch "name=score: flaw" [--stretch ...] [--project <dir>]
     every stretch below the first screen (the sections between and below the patterns: lists, shop,
     timetable, footer), each judged on its own by a fresh-context judge (agents/judge.md, Joins mode). A stretch
     under ${JOIN_PASS} fails: rebuild it from a library section pattern (patterns pick --section "<what it does>") or
     cut it; under ${JOIN_FLOOR} it is never overridden. The page scores at most one above its weakest stretch. Exit 1 when a stretch is weak.`;

export async function run(argv) {
  const [sub, ...rest] = argv;
  let flags;
  try { ({ flags } = parseArgs(rest, { string: ['project', 'file'], multi: ['stretch'] })); }
  catch (e) { console.error(`${e.message}\n\n${USAGE}`); return 2; }
  const dir = flags.project || process.cwd();
  try {
    if (sub === 'record') {
      const r = recordJoins(dir, { file: flags.file, stretches: flags.stretch || [] });
      for (const x of r.weak) console.log(`FAIL join-weak: ${x.name} ${x.score}: ${x.flaw} (rebuild it from a library section pattern: patterns pick --section "<what it does>"; or cut it)`);
      console.log(`joins: weakest ${r.weakest}; the page scores at most ${r.cap}`);
      return r.weak.length ? 1 : 0;
    }
    console.error(USAGE); return 2;
  } catch (e) {
    if (e instanceof ProgressError) { console.error(`joins: ${e.message}`); return 2; }
    throw e;
  }
}

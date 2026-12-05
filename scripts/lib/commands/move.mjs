import { parseArgs } from '../args.mjs';
import { adaptable, loadPatterns, roleOf, statusLabel } from '../patterns.mjs';
import { startMove, recordMove, moveVerdict, readProgress, MOVE, ProgressError } from '../progress.mjs';

const USAGE = `Usage:
  move start --name <slug> --what "<the core move in one line, as the brief names it>"
             (--from <pattern> | --scratch "<why no library pattern can carry it>")
                 library-first: start from a pattern rated 5 or kept at 4 (patterns pick --move "<the move>") and adapt it
  move record --file <move demo.html> --score <1-7> --flaws "top flaw|second|third" [--cheap "<cheap core material>"] (caps at 2)
                 the judge's score of the move alone (agents/judge.md, Move mode; pattern anchors, 5 = "fine tuning needed")
  move show [--json]
All take [--project <dir>] (default: current folder). The move is built as a standalone demo first and goes
onto the page only at ${MOVE.pass}, inside a ${MOVE.boxMin}-minute box (lanes/new.md §4b). Exit 1 while the move is under ${MOVE.pass}.`;

export async function run(argv) {
  const [sub, ...rest] = argv;
  let flags;
  try { ({ flags } = parseArgs(rest, { string: ['project', 'name', 'what', 'from', 'scratch', 'dir', 'file', 'score', 'flaws', 'cheap'], boolean: ['json'] })); }
  catch (e) { console.error(`${e.message}\n\n${USAGE}`); return 2; }
  const dir = flags.project || process.cwd();
  try {
    if (sub === 'start') {
      let from = null;
      if (flags.from) {
        const p = loadPatterns(flags.dir).find((x) => x.name === flags.from);
        if (!p) { console.error(`move: no library pattern "${flags.from}" (patterns pick --move "<the move>" lists the sources)`); return 2; }
        if (!adaptable(p.meta)) { console.error(`move: ${p.name} is ${statusLabel(p.meta) || 'unrated'}; a move starts from a pattern rated 5 or kept at 4 (patterns pick --move)`); return 2; }
        from = { name: p.name, status: p.meta.rating.status, score: p.meta.rating.score, role: roleOf(p), demo: p.demo };
      }
      startMove(dir, { name: flags.name, what: flags.what, from, scratch: flags.scratch });
      console.log(from
        ? `move: ${flags.name} started from ${from.name} (${from.status} ${from.score}); ${MOVE.boxMin}-min box. Copy ${from.demo} and its pattern.css/js into a standalone demo, adapt it to the brand and this move, have a fresh-context judge score it alone (Move mode), then \`move record\``
        : `move: ${flags.name} started from scratch; ${MOVE.boxMin}-min box. Build it as a standalone demo with principles.md, have a fresh-context judge score it alone (Move mode), then \`move record\``);
      return 0;
    }
    if (sub === 'record') {
      const v = recordMove(dir, { file: flags.file, score: flags.score, flaws: flags.flaws, cheap: flags.cheap });
      console.log(`${v.status === 'ready' ? 'READY' : v.status === 'time-box' ? 'TIME-BOX' : 'ITERATE'} move: ${v.advice}`);
      return v.status === 'ready' ? 0 : 1;
    }
    if (sub === 'show') {
      const s = readProgress(dir);
      if (!s?.move) { console.log('move: none started'); return 0; }
      const v = moveVerdict(s.move);
      if (flags.json) console.log(JSON.stringify({ ...s.move, verdict: v }, null, 2));
      else console.log([`move ${s.move.name}: ${s.move.what}${s.move.from ? ` (from ${s.move.from.name})` : s.move.scratch ? ` (from scratch: ${s.move.scratch})` : ''}`, ...s.move.tries.map((t, i) => `  try ${i + 1}: ${t.score}${t.flaws.length ? ` (${t.flaws.join('; ')})` : ''}  ${t.file}`), `  ${v.status}: ${v.advice}`].join('\n'));
      return 0;
    }
    console.error(USAGE); return 2;
  } catch (e) {
    if (e instanceof ProgressError) { console.error(`move: ${e.message}`); return 2; }
    throw e;
  }
}

import { parseArgs } from '../args.mjs';
import { startMove, recordMove, moveVerdict, readProgress, MOVE, ProgressError } from '../progress.mjs';

const USAGE = `Usage:
  move start --name <slug> --what "<the core move in one line, as the brief names it>"
  move record --file <move demo.html> --score <1-7> --flaws "top flaw|second|third"
                 the judge's score of the move alone (agents/judge.md, Move mode; pattern anchors, 5 = "fine tuning needed")
  move show [--json]
All take [--project <dir>] (default: current folder). The move is built as a standalone demo first and goes
onto the page only at ${MOVE.pass}, inside a ${MOVE.boxMin}-minute box (lanes/new.md §4b). Exit 1 while the move is under ${MOVE.pass}.`;

export async function run(argv) {
  const [sub, ...rest] = argv;
  let flags;
  try { ({ flags } = parseArgs(rest, { string: ['project', 'name', 'what', 'file', 'score', 'flaws'], boolean: ['json'] })); }
  catch (e) { console.error(`${e.message}\n\n${USAGE}`); return 2; }
  const dir = flags.project || process.cwd();
  try {
    if (sub === 'start') { startMove(dir, { name: flags.name, what: flags.what }); console.log(`move: ${flags.name} started; ${MOVE.boxMin}-min box. Build it as a standalone demo, judge it alone (Move mode), then \`move record\``); return 0; }
    if (sub === 'record') {
      const v = recordMove(dir, { file: flags.file, score: flags.score, flaws: flags.flaws });
      console.log(`${v.status === 'ready' ? 'READY' : v.status === 'time-box' ? 'TIME-BOX' : 'ITERATE'} move: ${v.advice}`);
      return v.status === 'ready' ? 0 : 1;
    }
    if (sub === 'show') {
      const s = readProgress(dir);
      if (!s?.move) { console.log('move: none started'); return 0; }
      const v = moveVerdict(s.move);
      if (flags.json) console.log(JSON.stringify({ ...s.move, verdict: v }, null, 2));
      else console.log([`move ${s.move.name}: ${s.move.what}`, ...s.move.tries.map((t, i) => `  try ${i + 1}: ${t.score}${t.flaws.length ? ` (${t.flaws.join('; ')})` : ''}  ${t.file}`), `  ${v.status}: ${v.advice}`].join('\n'));
      return 0;
    }
    console.error(USAGE); return 2;
  } catch (e) {
    if (e instanceof ProgressError) { console.error(`move: ${e.message}`); return 2; }
    throw e;
  }
}

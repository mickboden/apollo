import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from '../args.mjs';
import { judgeBrief, JUDGE_MODES } from '../judgebrief.mjs';

const USAGE = `Usage:
  judge-brief --mode ${Object.keys(JUDGE_MODES).join('|')} --page <file> --request "<the request>" --task "<the core task>" --out <dir>
              [--stretch "<name>" ...]   (joins: the stretches to score)
  Writes <dir>/BRIEF.md for a fresh-context judge sub-agent (spawned with no history): the page, the request and the core
  task only, never the build's REPORT, PROGRESS, .design, move tries or earlier scores. The in-job self-judge, the move
  judge and the joins judge all use it (lanes/new.md §7b, gates.md "Self-judge").`;

export async function run(argv) {
  let flags;
  try { ({ flags } = parseArgs(argv, { string: ['mode', 'page', 'request', 'task', 'out'], multi: ['stretch'] })); }
  catch (e) { console.error(`${e.message}\n\n${USAGE}`); return 2; }
  let text;
  try { text = judgeBrief({ mode: flags.mode || 'solo', page: flags.page, request: flags.request, task: flags.task, out: flags.out, stretches: flags.stretch || [] }); }
  catch (e) { console.error(`judge-brief: ${e.message}\n\n${USAGE}`); return 2; }
  mkdirSync(flags.out, { recursive: true });
  writeFileSync(join(flags.out, 'BRIEF.md'), text);
  console.log(`judge-brief: ${join(flags.out, 'BRIEF.md')} written. Spawn the judge with no history (fork none) and only this brief; read its output when it finishes.`);
  return 0;
}

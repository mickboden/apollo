import { parseArgs } from '../args.mjs';
import { timeCheck, formatTime } from '../timebudget.mjs';
import { startProgress, addProgress, addBar, judgeRepeats, addOverride, finishProgress, clearProgress, readProgress, formatProgress, verifyProgress, REQUIRED_GATES, ProgressError } from '../progress.mjs';

const USAGE = `Usage:
  progress start --lane <lane> --request "<one line>" [--open] [--budget <minutes>]   the budget defaults to the lane's plan (New: 36 min, 40 with --open: no core move or look named)
  progress time [--json]      the time check: elapsed against the lane's plan, and what to cut when behind
  progress add --phase <phase> [--pick "<pick>"] [--gate name=result]... [--finding "<text>"]... [--resolved "<text>"|all]... [--next "<step>"] [--loop <n>] [--note "<text>"]
  progress bar --score <1-7> --gap "<biggest gap>" [--kind <gap kind>] [--method "<what this loop changed in method>"]   records a critic-bar verdict; the same gap twice means the next loop changes method
  progress override --gate <gate> --finding "<exact finding>" --reason "<why it is not a real problem>"
  progress verify [--files <build files, comma-separated>] [--require scroll,flow]   before hand-over: every gate the lane needs passed (or has an override) and none is older than the build files
  progress show [--json]      progress done [--note "<text>"]      progress clear
All take [--project <dir>] (default: current folder). State lives in <project>/.design/progress.json.`;

export async function run(argv) {
  const [sub, ...rest] = argv;
  let flags;
  try { ({ flags } = parseArgs(rest, { string: ['project', 'lane', 'request', 'budget', 'phase', 'pick', 'next', 'note', 'loop', 'gate', 'finding', 'reason', 'files', 'require', 'score', 'gap', 'kind', 'method'], boolean: ['json', 'open'], multi: sub === 'add' ? ['gate', 'finding', 'resolved'] : [] })); }
  catch (e) { console.error(`${e.message}\n\n${USAGE}`); return 2; }
  const dir = flags.project || process.cwd();
  try {
    if (sub === 'start') { const s = startProgress(dir, flags); console.log(`progress: started ${flags.lane} run${s.budgetMin ? `; budget ${s.budgetMin} min (check with \`progress time\`)` : ''}`); return 0; }
    if (sub === 'time') { const t = timeCheck(readProgress(dir)); console.log(flags.json ? JSON.stringify(t, null, 2) : formatTime(t)); return t ? 0 : 2; }
    if (sub === 'add') { const s = addProgress(dir, { ...flags, gates: flags.gate || [], findings: flags.finding || [], resolved: flags.resolved || [] }); console.log(`progress: ${s.phase} saved${s.next ? `; next: ${s.next}` : ''}`); if (s.budgetMin) console.log(formatTime(timeCheck(s))); return 0; }
    if (sub === 'bar') {
      const s = addBar(dir, flags);
      console.log(`progress: bar ${flags.score} recorded (loop ${s.bars.length})`);
      for (const f of judgeRepeats(s.bars)) console.log(`${f.pending ? 'NEXT' : 'FAIL'} ${f.rule}: ${f.detail}`);
      return 0;
    }
    if (sub === 'override') { addOverride(dir, flags); console.log(`progress: override recorded for ${flags.gate}; state it in the hand-over`); return 0; }
    if (sub === 'verify') {
      const files = (flags.files || '').split(',').map((f) => f.trim()).filter(Boolean);
      const s = readProgress(dir);
      const f = verifyProgress(dir, { files, require: (flags.require || '').split(',').map((g) => g.trim()).filter(Boolean) });
      if (flags.json) console.log(JSON.stringify({ lane: s.lane, required: REQUIRED_GATES[s.lane], findings: f }, null, 2));
      else console.log(f.length ? f.map((x) => `FAIL ${x.rule}: ${x.detail}`).join('\n') : `progress: ready to hand over (${s.lane}: ${Object.keys(s.gates).join(', ') || 'no gates needed'}${files.length ? `, all newer than ${files.length} build file(s)` : ''})${s.overrides.length ? `\nList each override in the hand-over:\n${s.overrides.map((o) => `- ${o.gate}: "${o.finding}" because ${o.reason}`).join('\n')}` : ''}`);
      return f.length ? 1 : 0;
    }
    if (sub === 'done') { finishProgress(dir, flags); console.log('progress: run marked as handed over'); return 0; }
    if (sub === 'clear') { console.log(clearProgress(dir) ? 'progress: cleared' : 'progress: nothing to clear'); return 0; }
    if (sub === 'show') { const s = readProgress(dir); console.log(flags.json ? JSON.stringify(s, null, 2) : formatProgress(s).trimEnd()); return 0; }
    console.error(USAGE); return 2;
  } catch (e) {
    if (e instanceof ProgressError) { console.error(`progress: ${e.message}`); return 2; }
    throw e;
  }
}

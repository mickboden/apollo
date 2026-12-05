import { parseArgs } from '../args.mjs';
import { recordFirst, recordVersion, restoreBest, verifyPolish, readPolish, summary, PolishError, TARGET } from '../polish.mjs';

const USAGE = `Usage:
  polish first --candidates a.html,b.html,c.html --scores 3,4,2 [--motion 2,4,3 --material 3,3,2] [--bar 3,4,3] [--pick b.html --reason "<why the Director overrides>"]
  polish record --file out/index.html [--page out/index.html] --score <1-7> --flaws "top flaw|second|third" [--note "<what this loop changed>"] [--hard-fail mount,scroll | none] [--cheap "<cheap core material the judge named>"]
                                              --cheap (judge-solo.json cheapCore) caps the score at 2
                                              --file is the copy the judge saw; --page the deliverable (default: --file)
  polish restore [--file out/index.html]      copy the best-scoring snapshot back over the deliverable (the latest
                                              record's --page unless --file names another path)
  polish verify [--file out/index.html]       before hand-over: the file is the best judged snapshot that passes
                                              the hard gates (ties go to the newest)
  polish show [--json]                        loops, scores, minutes per page
All take [--project <dir>] (default: current folder). State lives in <project>/.design/polish.json.`;

export async function run(argv) {
  const [sub, ...rest] = argv;
  let flags;
  try { ({ flags } = parseArgs(rest, { string: ['project', 'candidates', 'scores', 'bar', 'motion', 'material', 'pick', 'reason', 'file', 'page', 'score', 'flaws', 'note', 'hard-fail', 'cheap'], boolean: ['json'] })); }
  catch (e) { console.error(`${e.message}\n\n${USAGE}`); return 2; }
  const dir = flags.project || process.cwd();
  const list = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
  try {
    if (sub === 'first') {
      const s = recordFirst(dir, { candidates: list(flags.candidates), scores: list(flags.scores), bar: list(flags.bar), motion: list(flags.motion), material: list(flags.material), pick: flags.pick, reason: flags.reason });
      const f = s.first; console.log(`polish: best of ${f.candidates.length} → ${f.candidates[f.chosen].file}${f.overridden ? ` (Director override: ${f.reason})` : ''}`);
      return 0;
    }
    if (sub === 'record') {
      const { state, findings } = recordVersion(dir, { file: flags.file, page: flags.page, score: flags.score, flaws: flags.flaws, note: flags.note, hardFail: flags['hard-fail'], cheap: flags.cheap });
      console.log(`polish: v${state.versions.length} recorded at ${state.versions.at(-1).score}${state.versions.at(-1).cheap ? ` (capped from ${flags.score}: cheap core material, ${state.versions.at(-1).cheap})` : ''}${state.versions.at(-1).hardFail.length ? ` (fails hard gates: ${state.versions.at(-1).hardFail.join(', ')})` : ''}`);
      for (const x of findings) console.log(`${x.pending ? 'NEXT' : 'FAIL'} ${x.rule}: ${x.detail}`);
      return findings.some((x) => !x.pending) ? 1 : 0;
    }
    if (sub === 'restore') { const b = restoreBest(dir, { file: flags.file }); console.log(`polish: restored v${b.v} (${b.score}) to ${b.target}`); return 0; }
    if (sub === 'verify') {
      const f = verifyPolish(dir, { file: flags.file }); const sm = summary(readPolish(dir));
      if (f.length) { console.log(f.map((x) => `FAIL ${x.rule}: ${x.detail}`).join('\n')); return 1; }
      console.log(`polish: hand over v${sm.best.v} at judge ${sm.best.score}${sm.best.score < TARGET ? ` (below ${TARGET}: say so)` : ''}; biggest flaws: ${sm.best.flaws.join('; ') || 'none named'}; ${sm.minutes ?? '?'} min`);
      return 0;
    }
    if (sub === 'show') { const sm = summary(readPolish(dir)); console.log(flags.json ? JSON.stringify(sm, null, 2) : sm.loops.map((l) => `v${l.v}  ${l.score}  ${l.minutes ?? '?'} min  ${l.flaws.join('; ')}`).join('\n') || 'polish: nothing recorded'); return 0; }
    console.error(USAGE); return 2;
  } catch (e) {
    if (e instanceof PolishError) { console.error(`polish: ${e.message}`); return 2; }
    throw e;
  }
}

// A fresh-context judge brief (the in-job self-judge, the move judge and the joins judge): the page, the request and
// the core task, and nothing else. Proof v2 (2026-12-05): the builder's own judge, who had watched the build, scored
// the editorial page 4; a fresh judge scored it 3. So the in-job judge is spawned with no build history: no REPORT,
// PROGRESS, .design, move tries, earlier judge files or chat, exactly like the final judge.
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const JUDGE_MODES = { solo: 'Solo mode', move: 'Move mode', joins: 'Joins mode', stretches: 'Stretches mode' };
const OUT = { solo: 'judge-solo.json', move: 'judge-move.json', joins: 'judge-joins.json', stretches: 'judge-stretches.json' };
// What the judge must never open: the build's history.
export const HISTORY = ['REPORT.md', 'PROGRESS.md', '.design/', '.apollo/', 'move/', 'offered/', 'judge-*.json', 'any earlier judge brief or output', 'the builder\'s notes or chat'];

export function judgeBrief({ mode = 'solo', page, request, task, out, chrome = process.env.CHROME_PATH || '', root = ROOT, stretches = [] } = {}) {
  if (!JUDGE_MODES[mode]) throw new Error(`--mode is ${Object.keys(JUDGE_MODES).join(', ')}`);
  if (!page) throw new Error('--page <the page or move demo> is required');
  if (!request) throw new Error('--request "<the request, as the person wrote it>" is required');
  if (!task) throw new Error('--task "<the core task to click through, or the move to watch>" is required');
  if (!out) throw new Error('--out <an empty folder outside the build> is required');
  const pageAbs = resolve(page), outAbs = resolve(out);
  if (outAbs.startsWith(dirname(pageAbs) + '/') || outAbs === dirname(pageAbs)) throw new Error('--out must be outside the build folder, so the judge has no reason to open it');
  const cal = join(root, 'evals', 'judge-calibration');
  const calFiles = existsSync(cal) ? readdirSync(cal).filter((f) => /^(round-\d+|patterns-.*)\.json$/.test(f)).sort((a, b) => (parseInt(a.split('-')[1]) || 0) - (parseInt(b.split('-')[1]) || 0)).filter((f, i, all) => /^patterns/.test(f) || all.filter((x) => /^round/.test(x)).slice(-4).includes(f)).map((f) => join(cal, f)) : [];
  const top = join(root, 'skills', 'director', 'references', 'bar', 'top.md');
  const what = mode === 'move' ? 'Move demo' : 'Page';
  const look = mode === 'stretches'
    ? `Score every stretch of the page on its own, the first screen included${stretches.length ? ` (${stretches.join(', ')}; add any the page has that are not named)` : ''}, at 1440, 1024 and 390 each; scroll to the end, walk the core task, run cli.mjs mount.`
    : mode === 'joins'
    ? `Score every stretch below the first screen on its own${stretches.length ? ` (${stretches.join(', ')}; add any the page has that are not named)` : ''}; look at 1440 and 390 and scroll to the end.`
    : `Look at 1440, 1024 and 390, ${mode === 'move' ? 'watch the opening and the whole move' : 'scroll to the end'}, ${mode === 'move' ? 'try the move as a visitor' : 'walk the core task'}, run cli.mjs mount${mode === 'move' ? ' --motion' : ' (--motion on a scroll story)'}.`;
  const final = { solo: 'score, top three flaws, note (three lines)', move: 'score, top flaw, note (three lines)', joins: 'one line per stretch (name, score, flaw)', stretches: 'one line per stretch (name, 1440/1024/390, flaw), then the weakest' }[mode];
  return `# Fresh judge (${JUDGE_MODES[mode]})

You have not seen this build being made and must not try to learn how it was made. Read ${join(root, 'agents', 'judge.md')} fully and follow its **${JUDGE_MODES[mode]}** (same method, scale and hard rules). Do not be kind: the builder acts on your score.
- Plugin root (\${CLAUDE_PLUGIN_ROOT}) = ${root}.${chrome ? ` Chrome: export CHROME_PATH=${chrome}.` : ''}
- ${what}: ${pageAbs}
- Request: ${request}
- Core task: ${task}
- Calibration files (read all, only these): ${[...calFiles, top].join(', ')}.
- Scratch folder: ${join(outAbs, 'scratch')}. Output: ${join(outAbs, OUT[mode])}.
- Open nothing else in the ${what.toLowerCase()}'s folder except the ${what.toLowerCase()} and the assets it loads: not ${HISTORY.join(', ')}. Never edit the ${what.toLowerCase()}. Never touch git.
- ${look}
Final message: ${final}.
`;
}

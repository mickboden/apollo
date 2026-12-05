import { join } from 'node:path';
import { writeFileSync, existsSync, readFileSync } from 'node:fs';
import { measureFirstScreen, resolveKind, purposeWords, IMPACT, PURPOSE } from '../first-screen.mjs';
import { TargetError, ChromeError } from '../cdp.mjs';
import { parseArgs } from '../args.mjs';
import { defaultOut } from '../outdir.mjs';

const USAGE = 'Usage: first-screen <url|file> [--type <type>] [--app] [--words "swim, lesson, pool"] [--task "<core task line>"] [--steps flow.json] [--widths 1440,390] [--out dir] [--json]';

// The first screen on its own. Sites and posters: does it catch you, or is it a dated slide?
// Apps and data screens: what is this, and what do I tap first? (first-screen.md)
export async function run(argv) {
  const { flags, positionals } = parseArgs(argv, { string: ['type', 'words', 'task', 'steps', 'widths', 'out', 'project'], boolean: ['json', 'app'] });
  if (!positionals[0]) { console.error(USAGE); return 2; }
  const kind = resolveKind(flags.type, { app: flags.app });
  let task = flags.task;
  if (!task && flags.steps) {
    if (!existsSync(flags.steps)) { console.error(`first-screen not run: ${flags.steps} not found\n${USAGE}`); return 2; }
    try { task = JSON.parse(readFileSync(flags.steps, 'utf8')).task; } catch (e) { console.error(`first-screen not run: ${flags.steps}: ${e.message}`); return 2; }
  }
  const words = purposeWords({ words: flags.words, task });
  const widths = flags.widths ? flags.widths.split(',').map(Number).filter((w) => w >= 240) : undefined;
  const app = flags.app || ['app', 'mobile', 'phone', 'mobile-app', 'mobile-screen'].includes(flags.type);
  try {
    const outDir = defaultOut('first-screen', { out: flags.out, project: flags.project });
    const r = await measureFirstScreen(positionals[0], { kind, widths, words, app, outDir });
    writeFileSync(join(outDir, 'first-screen.json'), JSON.stringify({ target: positionals[0], at: new Date().toISOString(), limits: { impact: IMPACT, purpose: PURPOSE }, ...r }, null, 2));
    if (flags.json) console.log(JSON.stringify(r, null, 2));
    else {
      for (const v of r.views) {
        const h = v.headline ? `headline ${v.headline.size}px over ${v.headline.lines} lines` : 'no headline';
        const p = v.picture ? `picture ${Math.round(v.picture.widthShare * 100)}% wide` : 'no picture';
        console.log(`first-screen @${v.width} (${r.kind}): ${h}, ${p}, ${v.buttons} buttons${v.tells.length ? `, tells: ${v.tells.join(', ')}` : ''}${v.cryptic ? `, cryptic items ${v.cryptic}, names ${v.named.join('/') || 'nothing from the task'}` : ''}`);
      }
      if (r.kind === 'purpose' && !words.length) console.log('note: pass --words "<what it is, in nouns>" or --task (or --steps with a "task") so the check can see whether the screen names its purpose');
      console.log(r.findings.length ? r.findings.map((f) => `FAIL ${f.rule} @${f.width}: ${f.detail}`).join('\n') : (r.kind === 'purpose' ? 'first-screen: says what it is and offers a first tap' : 'first-screen: no dated-slide pattern'));
      console.log('measured with reduced motion and finished entrance animations (the settled screen); judge the opening with motion --opening');
      console.log(`screenshots: ${outDir}/first-screen-<width>.png (look at them: the checks catch the template, not a missing idea)`);
    }
    return r.findings.length ? 1 : 0;
  } catch (e) {
    if (e instanceof TargetError || e instanceof ChromeError) { console.error(`first-screen not run: ${e.message}`); return 2; }
    throw e;
  }
}

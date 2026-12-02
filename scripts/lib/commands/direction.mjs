import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseDirection, checkDirection } from '../style.mjs';
import { parseArgs } from '../args.mjs';
import { loadContext } from '../profiles.mjs';
import { checkMotionDirection } from '../style.mjs';

const USAGE = 'Usage: direction [--project dir] [--file path] [--brief "the person\'s words"] [--json]';

// Is the style decided from the brief before anything is built? Reads the "## Direction" section of
// .design/project.md (or --file), checks every field, the ground's reason and the WHY line (style.md).
export async function run(argv) {
  const { flags } = parseArgs(argv, { string: ['project', 'file', 'brief'], boolean: ['json'] });
  const file = flags.file || join(flags.project || '.', '.design/project.md');
  if (!existsSync(file)) { console.error(`direction not run: ${file} not found (project init, then write the Direction; style.md)\n${USAGE}`); return 2; }
  const fields = parseDirection(readFileSync(file, 'utf8'));
  const findings = checkDirection(fields, { brief: flags.brief || '' });
  // The project's motion dial against a story brief (cinematic, journey, scroll story → showcase).
  const ctx = loadContext({ projectDir: flags.project || '.' });
  if (ctx.errors.length) { console.error(`direction not run: ${ctx.errors.join('; ')}`); return 2; }
  for (const f of checkMotionDirection(fields, { brief: flags.brief || '', dial: ctx.dials.motion })) if (f.detail.includes('motion dial') && !findings.some((x) => x.detail === f.detail)) findings.push(f);
  if (flags.json) console.log(JSON.stringify({ file, fields, findings }, null, 2));
  else {
    if (fields) console.log(`direction: ${fields.GROUND || '?'} · type ${fields.TYPE || '?'} · tools ${fields.TOOLS || '?'}`);
    console.log(findings.length ? findings.map((f) => `FAIL ${f.rule}: ${f.detail}`).join('\n') : 'direction: decided from the brief, with a why');
  }
  return findings.length ? 1 : 0;
}

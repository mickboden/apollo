import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readStyle, parseDirection, checkBuild } from '../style.mjs';
import { TargetError, ChromeError } from '../cdp.mjs';
import { parseArgs } from '../args.mjs';

const USAGE = 'Usage: style <url|file> [--project dir] [--width 1440] [--json]';

// What look did the build actually ship (ground, headline treatment, type, accent), and does it
// match the Direction the project declared? Drift and an unchosen two-tone line fail.
export async function run(argv) {
  const { flags, positionals } = parseArgs(argv, { string: ['project', 'width'], boolean: ['json'] });
  if (!positionals[0]) { console.error(USAGE); return 2; }
  try {
    const s = await readStyle(positionals[0], { width: Number(flags.width) || 1440 });
    const pf = join(flags.project || '.', '.design/project.md');
    const fields = existsSync(pf) ? parseDirection(readFileSync(pf, 'utf8')) : null;
    const findings = fields ? checkBuild(s, fields) : [];
    if (flags.json) { const { headlines, ...rest } = s; console.log(JSON.stringify({ ...rest, direction: fields, findings }, null, 2)); }
    else {
      console.log(`style: ${s.ground} ground (L* ${s.meanL}${s.firstScreen !== s.ground ? `, first screen ${s.firstScreen}` : ''}), headline ${s.headline}${s.twoToneCount ? ` ×${s.twoToneCount}` : ''}, type ${s.pairing}${s.displayCase === 'caps' ? ' (caps)' : ''}, accent ${s.accent}`);
      if (!fields) console.log('style: no Direction in the project layer, so nothing to compare against (direction; style.md)');
      else console.log(findings.length ? findings.map((f) => `FAIL ${f.rule}: ${f.detail}`).join('\n') : 'style: the build matches its Direction');
    }
    return findings.length ? 1 : 0;
  } catch (e) {
    if (e instanceof TargetError || e instanceof ChromeError) { console.error(`style not run: ${e.message}`); return 2; }
    throw e;
  }
}

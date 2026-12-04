import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { measureMount } from '../mount.mjs';
import { TargetError, ChromeError } from '../cdp.mjs';
import { parseArgs } from '../args.mjs';

const USAGE = 'Usage: mount <url|file> [--width 1440] [--motion] [--out dir] [--json]';

// The robustness gate (render-matrix.md, "Hidden start and resize"): the page loaded in a 0×0 frame and then
// shown, and opened at the phone size and resized, still renders, still moves and its canvases follow their
// boxes. --motion (motion, story and 3D pages) also fails a first screen that does not move within 2 s.
export async function run(argv) {
  const { flags, positionals } = parseArgs(argv, { string: ['width', 'out'], boolean: ['json', 'motion'] });
  if (!positionals[0]) { console.error(USAGE); return 2; }
  try {
    const width = Number(flags.width || 1440);
    if (flags.out) mkdirSync(flags.out, { recursive: true });
    const r = await measureMount(positionals[0], { width, height: width < 600 ? 844 : 900, expectMotion: !!flags.motion, out: flags.out || null });
    if (flags.out) writeFileSync(join(flags.out, 'mount.json'), JSON.stringify({ at: new Date().toISOString(), target: positionals[0], ...r }, null, 2));
    if (flags.json) console.log(JSON.stringify(r, null, 2));
    else {
      const f = (s) => `${Math.round(Math.max(s.ink, s.detail) * 100)}% covered${s.diff === null || s.diff === undefined ? '' : `, moves ${s.diff}`}`;
      console.log(`mount @${r.width}: direct ${f(r.direct)} · hidden then shown ${f(r.mounted)} · phone→desktop ${f(r.resized)}`);
      console.log(r.findings.length ? r.findings.map((x) => `FAIL ${x.rule}: ${x.detail}`).join('\n') : 'mount: renders after a hidden start and after a resize');
    }
    return r.findings.length ? 1 : 0;
  } catch (e) {
    if (e instanceof TargetError || e instanceof ChromeError) { console.error(`mount not run: ${e.message}`); return 2; }
    throw e;
  }
}

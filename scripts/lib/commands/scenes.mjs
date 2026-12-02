import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readScenes } from '../scenes.mjs';
import { TargetError, ChromeError } from '../cdp.mjs';
import { parseArgs } from '../args.mjs';

const USAGE = 'Usage: scenes <url|file> [--width 1440] [--out dir] [--json]';

// For showcase and scroll-story pages (motion-standard.md, "Signature motion" and "Scene transitions"):
// fails `no-signature-motion` when nothing big carries through the story and `hard-cut-scenes` when
// scenes meet at hard straight edges.
export async function run(argv) {
  const { flags, positionals } = parseArgs(argv, { string: ['width', 'out'], boolean: ['json'] });
  if (!positionals[0]) { console.error(USAGE); return 2; }
  try {
    const r = await readScenes(positionals[0], { width: Number(flags.width || 1440), height: Number(flags.width) < 600 ? 844 : 900 });
    if (flags.out) { mkdirSync(flags.out, { recursive: true }); writeFileSync(join(flags.out, 'scenes.json'), JSON.stringify({ at: new Date().toISOString(), target: positionals[0], ...r }, null, 2)); }
    if (flags.json) console.log(JSON.stringify(r, null, 2));
    else {
      const s = r.signature;
      console.log(`scenes @${r.width}: ${r.stops} stops over ${r.maxScroll}px · signature ${s ? `${s.sel}${s.marked ? ' (marked)' : ''}: ${Math.round(s.peak * 100)}% of the viewport, ${s.live ? 'real-time' : s.loop ? 'looping' : `moves at ${s.changes} stops over ${Math.round(s.span * 100)}% of the scroll`}` : 'none'} · hard cuts ${r.cuts.length}${r.cuts.length ? ` (${r.cuts.map((c) => c.y).join(', ')})` : ''}`);
      console.log(r.findings.length ? r.findings.map((f) => `FAIL ${f.rule}: ${f.detail}`).join('\n') : 'scenes: a signature carries the story, scene changes are designed');
    }
    return r.findings.length ? 1 : 0;
  } catch (e) {
    if (e instanceof TargetError || e instanceof ChromeError) { console.error(`scenes not run: ${e.message}`); return 2; }
    throw e;
  }
}

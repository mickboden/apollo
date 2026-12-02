import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readImagery } from '../imagery.mjs';
import { TargetError, ChromeError } from '../cdp.mjs';
import { parseArgs } from '../args.mjs';

const USAGE = 'Usage: imagery <url|file> [--width 1440] [--out dir] [--json]';

// For any page with photographs (imagery.md, "Photo quality" and "One grade"): fails `dim-photo`,
// `low-detail-photo`, `past-native`, `weak-product-photo` and `mixed-grade`.
export async function run(argv) {
  const { flags, positionals } = parseArgs(argv, { string: ['width', 'out'], boolean: ['json'] });
  if (!positionals[0]) { console.error(USAGE); return 2; }
  try {
    const width = Number(flags.width || 1440);
    const r = await readImagery(positionals[0], { width, height: width < 600 ? 844 : 900 });
    if (flags.out) { mkdirSync(flags.out, { recursive: true }); writeFileSync(join(flags.out, 'imagery.json'), JSON.stringify({ at: new Date().toISOString(), target: positionals[0], ...r }, null, 2)); }
    if (flags.json) console.log(JSON.stringify(r, null, 2));
    else {
      console.log(`imagery @${r.width}: ${r.photos.length} photo${r.photos.length === 1 ? '' : 's'} measured`);
      for (const p of r.photos) console.log(`  ${p.src.startsWith('data:') ? `${p.sel} (inline)` : p.src.replace(/^https?:\/\/(www\.)?/, '').split('?')[0].slice(-50)}${p.product ? ' (product)' : ''}: ${p.w}×${p.h} from ${p.nw}px (${p.scale}×) · L* ${p.L} ±${p.sdL} · detail ${p.detail} · b* ${p.b} C* ${p.C}`);
      console.log(r.findings.length ? r.findings.map((f) => `FAIL ${f.rule}: ${f.detail}`).join('\n') : (r.photos.length ? 'imagery: photos are bright, sharp, within their pixels and share one grade' : 'imagery: no photographs to judge'));
    }
    return r.findings.length ? 1 : 0;
  } catch (e) {
    if (e instanceof TargetError || e instanceof ChromeError) { console.error(`imagery not run: ${e.message}`); return 2; }
    throw e;
  }
}

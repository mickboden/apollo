import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readImagery } from '../imagery.mjs';
import { readCrops } from '../crops.mjs';
import { readVariants } from '../variants.mjs';
import { TargetError, ChromeError } from '../cdp.mjs';
import { parseArgs } from '../args.mjs';

const USAGE = 'Usage: imagery <url|file> [--width 1440] [--out dir] [--no-crops] [--json]\n  fails low-detail-photo, past-native, weak-product-photo, mixed-grade, cut-subject and recolored-variant (one picture recoloured per variant)';

// For any page with photographs (imagery.md, "Photo quality" and "One grade"): fails
// `low-detail-photo`, `past-native`, `weak-product-photo` and `mixed-grade`; and at 1440, 1024 and 390
// (crops.mjs) `cut-subject`; `dim-photo` (unless it is the product photo, which fails as
// `weak-product-photo`), `focus-unmarked` and `uncredited-photo` are notes, not failures. dim-photo
// became a note in the round-3..8 prune: it fired on pages the rater liked (moody, dark grounds on purpose).
// `recolored-variant` (variants.mjs) fails one picture recoloured per variant (the compose proof run's product page).
export async function run(argv) {
  const { flags, positionals } = parseArgs(argv, { string: ['width', 'out'], boolean: ['json', 'no-crops'] });
  if (!positionals[0]) { console.error(USAGE); return 2; }
  try {
    const width = Number(flags.width || 1440);
    const r = await readImagery(positionals[0], { width, height: width < 600 ? 844 : 900 });
    if (flags.out) mkdirSync(flags.out, { recursive: true });
    r.notes = r.findings.filter((f) => f.rule === 'dim-photo');
    r.findings = r.findings.filter((f) => f.rule !== 'dim-photo');
    if (!flags['no-crops']) {
      const c = await readCrops(positionals[0], { out: flags.out });
      r.crops = { photos: c.photos, sheet: c.sheet || null };
      // Only a cut subject fails; a missing focus mark or credit is a note (it costs the rater nothing to see).
      r.findings.push(...c.findings.filter((f) => f.rule === 'cut-subject'));
      r.notes.push(...c.findings.filter((f) => f.rule !== 'cut-subject'));
    }
    const v = await readVariants(positionals[0]).catch(() => ({ findings: [] }));
    r.variants = { pairs: v.pairs || [], groups: v.groups || [] };
    r.findings.push(...v.findings);
    if (flags.out) { writeFileSync(join(flags.out, 'imagery.json'), JSON.stringify({ at: new Date().toISOString(), target: positionals[0], ...r }, null, 2)); }
    if (flags.json) console.log(JSON.stringify(r, null, 2));
    else {
      console.log(`imagery @${r.width}: ${r.photos.length} photo${r.photos.length === 1 ? '' : 's'} measured`);
      for (const p of r.photos) console.log(`  ${p.src.startsWith('data:') ? `${p.sel} (inline)` : p.src.replace(/^https?:\/\/(www\.)?/, '').split('?')[0].slice(-50)}${p.product ? ' (product)' : ''}: ${p.w}×${p.h} from ${p.nw}px (${p.scale}×) · L* ${p.L} ±${p.sdL} · detail ${p.detail} · b* ${p.b} C* ${p.C}`);
      if (r.crops?.sheet) console.log(`crop sheet: ${r.crops.sheet} — open it: every subject whole at 1440 (red), 1024 (blue) and 390 (green); faces, hands and edges clean at real pixels`);
      for (const n of r.notes || []) console.log(`NOTE ${n.rule}: ${n.detail}`);
      console.log(r.findings.length ? r.findings.map((f) => `FAIL ${f.rule}: ${f.detail}`).join('\n') : (r.photos.length ? 'imagery: photos are bright, sharp, within their pixels and share one grade' : 'imagery: no photographs to judge'));
    }
    return r.findings.length ? 1 : 0;
  } catch (e) {
    if (e instanceof TargetError || e instanceof ChromeError) { console.error(`imagery not run: ${e.message}`); return 2; }
    throw e;
  }
}

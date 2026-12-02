import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { readPalette, judgePalette, samplePalette, hexesIn, AI_DEFAULTS } from '../palette.mjs';
import { parseDirection } from '../style.mjs';
import { TargetError, ChromeError } from '../cdp.mjs';
import { parseArgs } from '../args.mjs';

const USAGE = 'Usage: palette <url|file> [--type t] [--guess "#hex,#hex"] [--guess-page <url|file>] [--project dir] [--out dir] [--json]\n       palette sample <image url|file> [--k 6] [--json]\n       palette --defaults';

// The palette check (style.md, "Palette from a source"): an AI-default ground-and-accent pair fails
// (`default-palette`), and so does a page whose ground and accent match a blind guess written from the
// brief alone (`predictable-palette`). `sample` reads a source photograph into hex values.
export async function run(argv) {
  const { flags, positionals } = parseArgs(argv, { string: ['type', 'guess', 'guess-page', 'project', 'out', 'k'], boolean: ['json', 'defaults'] });
  if (flags.defaults) { for (const d of AI_DEFAULTS) console.log(`${d.id}: ${d.name}`); return 0; }
  try {
    if (positionals[0] === 'sample') {
      if (!positionals[1]) { console.error(USAGE); return 2; }
      const out = await samplePalette(positionals[1], { k: Number(flags.k || 6) });
      if (flags.json) console.log(JSON.stringify(out, null, 2));
      else { console.log(`palette sampled from ${positionals[1]}:`); for (const o of out) console.log(`  ${o.hex}  ${String(Math.round(o.share * 100)).padStart(3)}%  ${o.role}`); console.log('Write these into COLOUR with a job each, and the image into PALETTE-SOURCE.'); }
      return 0;
    }
    if (!positionals[0]) { console.error(USAGE); return 2; }
    const p = await readPalette(positionals[0], { type: flags.type });
    let guess = hexesIn(flags.guess || ''); let guessLabel = 'the blind guess';
    if (flags['guess-page']) {
      const g = await readPalette(flags['guess-page'], { type: flags.type });
      guess = [g.groundHex, g.accentHex].filter(Boolean); guessLabel = `the palette of ${flags['guess-page']}`;
    }
    // The brand's own colours may be a default pair: ASSETS or PALETTE-SOURCE says so.
    let excuse = false; let source = null;
    const pm = join(flags.project || '.', '.design/project.md');
    if (flags.project && existsSync(pm)) {
      const f = parseDirection(readFileSync(pm, 'utf8')) || {};
      source = f['PALETTE-SOURCE'] || null;
      excuse = /\b(brand|logo|existing|given)\b[^.;]{0,60}\b(colou?rs?|palette|hex|tokens?)\b|\b(colou?rs?|palette|tokens?)\b[^.;]{0,40}\b(brand|logo|given)\b/i.test(`${f.ASSETS || ''} ${source || ''}`) && !/none given/i.test(f.ASSETS || '');
    }
    const findings = judgePalette(p, { guess, guessLabel, excuse });
    const result = { ...p, source, guess, findings };
    if (flags.out) { mkdirSync(flags.out, { recursive: true }); writeFileSync(join(flags.out, 'palette.json'), JSON.stringify({ at: new Date().toISOString(), ...result }, null, 2)); }
    if (flags.json) console.log(JSON.stringify(result, null, 2));
    else {
      console.log(`palette: ground ${p.groundHex} · accent ${p.accentHex || 'none'} (${p.accentFamily || '-'})${p.statusSet ? ' · status set' : ''} · families ${p.families.map((f) => `${f.family} ${Math.round(f.share * 100)}%`).join(', ')}`);
      console.log(findings.length ? findings.map((f) => `FAIL ${f.rule}: ${f.detail}`).join('\n') : 'palette: not a default pair' + (guess.length ? ', not the guess' : ''));
    }
    return findings.length ? 1 : 0;
  } catch (e) {
    if (e instanceof TargetError || e instanceof ChromeError) { console.error(`palette not run: ${e.message}`); return 2; }
    throw e;
  }
}

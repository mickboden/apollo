import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { readStyle, judgeVariety } from '../style.mjs';
import { launch, TargetError, ChromeError } from '../cdp.mjs';
import { parseArgs } from '../args.mjs';

const USAGE = 'Usage: variety <file|dir|url...> [--width 1440] [--out file.json] [--json]';

// Every .html file in a folder (one level), else the targets as given.
function expand(targets) {
  const out = [];
  for (const t of targets) {
    let st = null; try { st = statSync(t); } catch { /* a URL */ }
    if (st?.isDirectory()) for (const f of readdirSync(t).sort()) { if (extname(f) === '.html') out.push(join(t, f)); }
    else out.push(t);
  }
  return out;
}

export async function run(argv) {
  const { flags, positionals } = parseArgs(argv, { string: ['width', 'out'], boolean: ['json'] });
  const targets = expand(positionals);
  if (!targets.length) { console.error(USAGE); return 2; }
  let browser;
  try {
    browser = await launch();
    const styles = [];
    for (const t of targets) {
      try { styles.push(await readStyle(t, { browser, width: Number(flags.width) || 1440 })); }
      catch (e) { if (e instanceof TargetError) { console.error(`variety: skipped ${t}: ${e.message}`); continue; } throw e; }
    }
    const v = judgeVariety(styles);
    const report = { at: new Date().toISOString(), ...v, styles: styles.map(({ headlines, ...s }) => s) };
    if (flags.out) writeFileSync(flags.out, JSON.stringify(report, null, 2));
    if (flags.json) console.log(JSON.stringify(report, null, 2));
    else {
      for (const s of styles) console.log(`${s.target}: ${s.ground} (L* ${s.meanL}${s.firstScreen !== s.ground ? `, first screen ${s.firstScreen}` : ''}), headline ${s.headline}${s.twoToneCount ? ` ×${s.twoToneCount}` : ''}, type ${s.pairing}${s.displayCase === 'caps' ? ' (caps)' : ''}, accent ${s.accent}`);
      console.log(`round: ${Object.entries(v.grounds).map(([k, c]) => `${c} ${k}`).join(', ')}; two-tone headlines on ${v.twoTone} of ${v.pages}; accents ${Object.entries(v.accents).map(([k, c]) => `${c} ${k}`).join(', ') || 'none'}`);
      console.log(v.findings.length ? v.findings.map((f) => `FAIL ${f.rule}: ${f.detail}`).join('\n') : 'variety: no house look across this round');
    }
    return v.findings.length ? 1 : 0;
  } catch (e) {
    if (e instanceof TargetError || e instanceof ChromeError) { console.error(`variety not run: ${e.message}`); return 2; }
    throw e;
  } finally { if (browser) await browser.close(); }
}

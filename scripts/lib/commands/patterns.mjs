import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parseArgs } from '../args.mjs';
import { checkPage, composeProblems, describe, indexTable, loadPatterns, pickPatterns, PATTERNS_DIR, validatePattern } from '../patterns.mjs';

const USAGE = `Usage:
  patterns list [--json]                         the library: proven building blocks to adapt (skills/screens/patterns/)
  patterns show <name>                           a pattern's README (what, when, when not, knobs) and its files
  patterns pick --brief "<request>" [--type t] [--limit 3] [--json]
                                                 the 1-3 patterns whose tags fit the brief; read their READMEs before building
  patterns check <file|dir> [--json]             fails pattern-unadapted when a page ships a pattern with its demo look
                                                 (demo copy, assets, or demo type plus palette)
  patterns compose <a,b,...> | --all [--json]    what breaks when these patterns share one page: shared class names, roots,
                                                 ids or global tokens, two Lenis, one asset name with other bytes (fails),
                                                 plus notes (libraries to load once, global CSS, per-pattern asset folders)
  patterns validate [--json]                     every pattern has a demo, README sections, knobs, fingerprint, pinned CDNs
  patterns index [--write]                       the library's index table (--write puts it into its README.md)
  (--dir <library> on any of them points at another library folder)`;

export async function run(argv) {
  const { flags, positionals } = parseArgs(argv, { string: ['brief', 'type', 'limit', 'dir'], boolean: ['json', 'write', 'all'] });
  const [sub, arg] = positionals;
  const dir = flags.dir || PATTERNS_DIR;
  const out = (o, text) => console.log(flags.json ? JSON.stringify(o, null, 2) : text);
  if (sub === 'list') {
    const lib = loadPatterns(dir);
    out(lib.map((p) => ({ name: p.name, ...p.meta, dir: p.dir })), lib.length ? lib.map(describe).join('\n') : '(no patterns yet)');
    return 0;
  }
  if (sub === 'show') {
    const p = loadPatterns(dir).find((x) => x.name === arg);
    if (!p) { console.error(`patterns: no pattern "${arg}". Try: patterns list`); return 2; }
    const c = p.meta.contract;
    const contract = c ? `\nContract: root ${c.root}; slots ${(c.slots || []).map((x) => x.name).join(', ')}; tokens ${(c.tokens || []).map((x) => x.name).join(', ')}\n  scroll ${c.globals?.scroll || '?'}; global CSS ${(c.globals?.css || []).join(', ') || 'none'}; window/document ${(c.globals?.js || []).join(', ') || 'none'}\n  budget ${c.budget?.assetsKB} KB assets, long tasks ≤ ${c.budget?.longTaskMs} ms, ≤ ${c.budget?.droppedPct}% dropped at 4× CPU${c.budget?.webgl ? ', WebGL' : ''}\n  (the full contract is in pattern.json; patterns compose a,b checks two patterns on one page)` : '\nContract: none yet';
    out({ ...p.meta, dir: p.dir, readme: p.readme }, `${p.readme}\n---\nFolder: ${p.dir}\nDemo: ${p.demo}\nCore: ${join(p.dir, 'pattern.css')}, ${join(p.dir, 'pattern.js')}${contract}`);
    return 0;
  }
  if (sub === 'pick') {
    if (!flags.brief) { console.error(USAGE); return 2; }
    const picks = pickPatterns(flags.brief, { type: flags.type, limit: Number(flags.limit || 3), dir });
    out(picks, picks.length
      ? `${picks.map((p) => `${p.name.padEnd(22)} ${p.title} — fits: ${p.why.join(', ')}`).join('\n')}\n\nRead each README (patterns show <name>), pick 1-3, then adapt them deeply: the brand's type, colours from its own photo or material, its own copy, pictures and pacing. Never ship the demo look (patterns check).`
      : 'No pattern fits this brief by its words. Look through `patterns list` yourself; build from scratch only when none fits.');
    return 0;
  }
  if (sub === 'check') {
    if (!arg) { console.error(USAGE); return 2; }
    const r = checkPage(arg, { dir });
    if (!r) { console.error(`patterns check: cannot read ${arg} (a file or a folder with index.html)`); return 2; }
    const lines = [`patterns check ${relative(process.cwd(), r.file) || r.file}: ${r.used.length ? `uses ${r.used.join(', ')}` : 'no data-pattern marker'}`];
    for (const f of r.findings) lines.push(`FAIL ${f.rule}  ${f.message}`);
    for (const n of r.notes) lines.push(`note ${n.rule}  ${n.message}`);
    if (!r.findings.length) lines.push('passed: no pattern ships with its demo look');
    out(r, lines.join('\n'));
    return r.findings.length ? 1 : 0;
  }
  if (sub === 'compose') {
    const lib = loadPatterns(dir);
    const names = flags.all ? lib.map((p) => p.name) : (arg || '').split(',').map((x) => x.trim()).filter(Boolean);
    const missing = names.filter((n) => !lib.some((p) => p.name === n));
    if (names.length < 2 || missing.length) { console.error(missing.length ? `patterns compose: no pattern ${missing.join(', ')}` : USAGE); return 2; }
    const r = composeProblems(names.map((n) => lib.find((p) => p.name === n)));
    out(r, [`patterns compose ${names.join(', ')}`, ...r.conflicts.map((x) => `FAIL ${x}`), ...r.notes.map((x) => `note ${x}`), r.conflicts.length ? '' : 'passed: no conflicts'].filter(Boolean).join('\n'));
    return r.conflicts.length ? 1 : 0;
  }
  if (sub === 'validate') {
    const lib = loadPatterns(dir);
    const res = lib.map((p) => ({ name: p.name, problems: validatePattern(p) }));
    out(res, res.length ? res.map((r) => r.problems.length ? `FAIL ${r.name}\n${r.problems.map((x) => `  - ${x}`).join('\n')}` : `ok   ${r.name}`).join('\n') : '(no patterns yet)');
    return res.some((r) => r.problems.length) ? 1 : 0;
  }
  if (sub === 'index') {
    const table = indexTable(loadPatterns(dir));
    if (!flags.write) { console.log(table); return 0; }
    const f = join(dir, 'README.md');
    const start = '<!-- index:start -->', end = '<!-- index:end -->';
    const cur = existsSync(f) ? readFileSync(f, 'utf8') : '';
    if (!cur.includes(start) || !cur.includes(end)) { console.error(`patterns index: ${f} needs ${start} and ${end} markers`); return 2; }
    writeFileSync(f, cur.slice(0, cur.indexOf(start) + start.length) + `\n${table}\n` + cur.slice(cur.indexOf(end)));
    console.log(`wrote the index of ${loadPatterns(dir).length} patterns into ${f}`);
    return 0;
  }
  console.error(USAGE);
  return 2;
}

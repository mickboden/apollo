import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parseArgs } from '../args.mjs';
import { existsSync as exists, statSync } from 'node:fs';
import { addPattern, pickSource, budgetProblems, checkPage, offerPattern, COMPOSE, composePage, composeProblems, describe, indexTable, loadPatterns, measurePage, pickPatterns, PATTERNS_DIR, validatePattern } from '../patterns.mjs';
import { findChrome } from '../cdp.mjs';

const USAGE = `Usage:
  patterns list [--json]                         the library: proven building blocks to adapt (skills/screens/patterns/)
  patterns show <name>                           a pattern's README (what, when, when not, knobs) and its files
  patterns pick --brief "<request>" [--type t] [--limit 4] [--all] [--json]
                                                 up to 4 patterns that fit the brief and fit on one page together (one
                                                 first-screen owner, ≤ 2 signature motions, held pin scroll ≤ ${COMPOSE.heldBudgetVh}vh beyond a screen per beat; product UI
                                                 and phone apps: quiet patterns only; never a noAutoPick pattern unless --all)
  patterns pick --move "<the core move>" [--type t] [--json]
  patterns pick --section "<what the stretch does>" [--type t] [--json]
                                                 library-first: the patterns a core move (or a weak stretch, rebuilt) starts
                                                 from: rated 5 or kept at 4, best fit first, every one of that role listed
  patterns pick --skeleton --brief "<request>" --type <landing|editorial type> [--json]
                                                 the rated whole-page skeletons a landing or editorial page starts from
  patterns check <file|dir> [--json]             fails pattern-unadapted when a page ships a pattern with its demo look
                                                 (demo copy, assets, or demo type plus palette)
  patterns compose <a,b,...> | --all [--json]    what breaks when these patterns share one page: shared class names, roots,
                                                 ids or global tokens, two Lenis, one asset name with other bytes, and
                                                 (not with --all) the page budgets (fails); plus notes (load libraries once…)
  patterns compose <page.html|dir> [--type t] [--static] [--json]
                                                 a built page: reads the data-pattern markers and fails too many patterns,
                                                 the page budgets (pins measured at 1440 unless --static), a loud pattern on
                                                 product UI, library conflicts, duplicate ids, a library loaded twice or at
                                                 two versions, two import maps, two Lenis
  patterns gate <page.html|dir> [--type t] [--static] [--json]
                                                 check + compose on a page in one go (the gates command runs this)
  patterns validate [--json]                     every pattern has a demo, README sections, knobs, fingerprint, pinned CDNs
  patterns offer <move-demo.html> --name <slug> --score <5-7> --out <dir> [--title "..."]
                                                 scaffold a judged signature move (5+ alone) as a library-format folder,
                                                 rating offered (admitted at 5+: pick uses it once added; the rater spot-checks); prints what
                                                 validate still needs
  patterns add <folder>                          validate an offered folder (no TODO left) and copy it into the library
  patterns index [--write]                       the library's index table (--write puts it into its README.md)
  (--dir <library> on any of them points at another library folder)
  new | verify | judge | promote | batch | coverage | gallery: the pattern factory (patterns help-factory)`;

export async function run(argv) {
  const factory = await import('./patterns-factory.mjs');
  if (factory.FACTORY_SUBS.has(argv[0])) return factory.run(argv);
  const { flags, positionals } = parseArgs(argv, { string: ['brief', 'move', 'section', 'type', 'limit', 'dir', 'name', 'score', 'out', 'title'], boolean: ['json', 'write', 'all', 'static', 'skeleton'] });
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
  if (sub === 'pick' && flags.skeleton) {
    const list = pickSource(flags.brief || '', { role: 'skeleton', type: flags.type, dir });
    const left = list.skipped.map((x) => `  not ${x.name}: ${x.why}`);
    out(list, list.length
      ? `${list.map((p) => `${p.name.padEnd(28)} ${String(`${p.status} ${p.rating}`).padEnd(10)} ${p.title}${p.score ? ` — fits: ${p.why.join(', ')}` : ''}`).join('\n')}${left.length ? `\n\nLeft out:\n${left.join('\n')}` : ''}\n\nStart the page from the best fit (patterns show <name>): \`skeleton start --from <name>\`, copy its demo, pattern.css and pattern.js, and adapt it to the brand: type, palette from its own pictures, its copy, real pictures per slot, the brief's core move in the skeleton's move section. Keep its sections, proportions and motion mechanics; replace a section only with another rated section (\`patterns pick --section\`). Every stretch must score ${5}+ at 1440, 1024 and 390 on a fresh judge (\`stretches record\`).`
      : `No rated skeleton for ${flags.type || 'this type'} in the library yet${left.length ? `\n\nLeft out:\n${left.join('\n')}` : ''}. \`skeleton start --none "<why>"\`, compose from rated patterns and sections (patterns pick --brief, --section); every stretch must still score 5+ at three sizes.`);
    return 0;
  }
  if (sub === 'pick' && (flags.move || flags.section)) {
    const role = flags.move ? 'move' : 'section';
    const list = pickSource(flags.move || flags.section, { role, type: flags.type, dir });
    const left = list.skipped.map((x) => `  not ${x.name}: ${x.why}`);
    const line = (p) => `${p.name.padEnd(22)} ${String(p.status ? `${p.status} ${p.rating}` : p.rating).padEnd(10)} ${p.title}${p.score ? ` — fits: ${p.why.join(', ')}` : ''}`;
    out(list, list.length
      ? `${list.map(line).join('\n')}${left.length ? `\n\nLeft out:\n${left.join('\n')}` : ''}\n\n${role === 'move'
        ? 'Start the core move from the best of these (patterns show <name>): `move start --from <name>`, then adapt it to the brand and the brief\'s move (its knobs, the brand\'s pictures, type and timing) and judge it alone. Build from scratch (`move start --scratch "<why none fits>"`, principles.md, the 12-minute box) only when none can carry the move.'
        : 'Rebuild the stretch from the best of these (patterns show <name>), adapted to the brand, or cut it. A stretch under 3 is never overridden.'}`
      : `No ${role} pattern rated 5 or kept at 4 in the library${left.length ? `\n\nLeft out:\n${left.join('\n')}` : ''}. ${role === 'move' ? 'Build the move from scratch: `move start --scratch "<why>"`, principles.md, the 12-minute box.' : 'Cut the stretch, or build it to the bar of the patterns around it.'}`);
    return 0;
  }
  if (sub === 'pick') {
    if (!flags.brief) { console.error(USAGE); return 2; }
    const picks = pickPatterns(flags.brief, { type: flags.type, limit: Number(flags.limit || COMPOSE.maxPatterns), dir, all: flags.all });
    const skipped = picks.skipped.filter((x) => !/^weak fit/.test(x.why)).map((x) => `  not ${x.name}: ${x.why}`);
    out(picks, picks.length
      ? `${picks.map((p) => `${p.name.padEnd(22)} ${p.title} — fits: ${p.why.join(', ')}`).join('\n')}${skipped.length ? `\n\nLeft out:\n${skipped.join('\n')}` : ''}\n\nRead each README (patterns show <name>) and keep the 2-4 that serve the concept, each with a reason (none when none fits). Adapt them deeply: the brand's type, colours from its own photo or material, its own copy, pictures, proportions and motion timing; build the sections between them to the same bar. Never ship the demo look (patterns check); patterns compose <page> must pass.`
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
  const isPage = (a) => a && (/\.html?$/i.test(a) || (exists(a) && statSync(a).isDirectory())) && !a.includes(',');
  const pageCompose = async (a) => {
    let measured = null;
    if (!flags.static && findChrome()) { try { measured = await measurePage(a); } catch (e) { measured = { errors: [`measure failed: ${e.message}`] }; } }
    return composePage(a, { dir, type: flags.type, measured });
  };
  const composeLines = (r) => [`patterns compose ${relative(process.cwd(), r.file) || r.file}: ${r.used.length ? `uses ${r.used.join(', ')}` : 'no patterns'}`, ...r.conflicts.map((x) => `FAIL ${x}`), ...r.notes.map((x) => `note ${x}`), r.conflicts.length ? '' : 'passed: the patterns compose on this page'].filter(Boolean);
  if (sub === 'compose' && isPage(arg)) {
    const r = await pageCompose(arg);
    if (!r) { console.error(`patterns compose: cannot read ${arg} (a file or a folder with index.html)`); return 2; }
    out(r, composeLines(r).join('\n'));
    return r.conflicts.length ? 1 : 0;
  }
  if (sub === 'gate') {
    if (!arg) { console.error(USAGE); return 2; }
    const c = checkPage(arg, { dir });
    if (!c) { console.error(`patterns gate: cannot read ${arg} (a file or a folder with index.html)`); return 2; }
    const r = await pageCompose(arg);
    const lines = [...c.findings.map((f) => `FAIL ${f.rule}  ${f.message}`), ...composeLines(r), ...c.notes.map((n) => `note ${n.rule}  ${n.message}`)];
    if (!c.findings.length) lines.push('passed: no pattern ships with its demo look');
    out({ check: c, compose: r }, lines.join('\n'));
    return c.findings.length || r.conflicts.length ? 1 : 0;
  }
  if (sub === 'compose') {
    const lib = loadPatterns(dir);
    const names = flags.all ? lib.map((p) => p.name) : (arg || '').split(',').map((x) => x.trim()).filter(Boolean);
    const missing = names.filter((n) => !lib.some((p) => p.name === n));
    if (names.length < 2 || missing.length) { console.error(missing.length ? `patterns compose: no pattern ${missing.join(', ')}` : USAGE); return 2; }
    const list = names.map((n) => lib.find((p) => p.name === n));
    const r = composeProblems(list);
    if (!flags.all) r.conflicts.push(...budgetProblems(list));
    out(r, [`patterns compose ${names.join(', ')}`, ...r.conflicts.map((x) => `FAIL ${x}`), ...r.notes.map((x) => `note ${x}`), r.conflicts.length ? '' : 'passed: no conflicts'].filter(Boolean).join('\n'));
    return r.conflicts.length ? 1 : 0;
  }
  if (sub === 'validate') {
    const lib = loadPatterns(dir);
    const res = lib.map((p) => ({ name: p.name, problems: validatePattern(p) }));
    out(res, res.length ? res.map((r) => r.problems.length ? `FAIL ${r.name}\n${r.problems.map((x) => `  - ${x}`).join('\n')}` : `ok   ${r.name}`).join('\n') : '(no patterns yet)');
    return res.some((r) => r.problems.length) ? 1 : 0;
  }
  if (sub === 'offer') {
    if (!arg) { console.error(USAGE); return 2; }
    let r; try { r = offerPattern(arg, { name: flags.name, score: flags.score, out: flags.out, title: flags.title }); } catch (e) { console.error(`patterns offer: ${e.message}`); return 2; }
    out(r, [`patterns offer: scaffolded ${r.dir} (rating: judge ${flags.score}, offered; admitted at 5+, picked once \`patterns add\` copies it into the library)`, ...(r.problems.length ? ['Before `patterns add`, fill in:', ...r.problems.map((x) => `  - ${x}`)] : ['validate passes'])].join('\n'));
    return 0;
  }
  if (sub === 'add') {
    if (!arg) { console.error(USAGE); return 2; }
    const r = addPattern(arg, { dir });
    out(r, r.added ? `patterns add: ${r.dest}` : `patterns add: not added\n${r.problems.map((x) => `  - ${x}`).join('\n')}`);
    return r.added ? 0 : 1;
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
  if (sub === 'help-factory') { console.log(factory.FACTORY_USAGE); return 0; }
  console.error(USAGE);
  return 2;
}

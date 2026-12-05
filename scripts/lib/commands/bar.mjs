import { join } from 'node:path';
import { parseArgs } from '../args.mjs';
import { defaultOut } from '../outdir.mjs';
import { BAR_TYPES, BAR_ALIASES, GROUNDS, resolveType, barFor, listBar, groundOf } from '../bar.mjs';
import { TargetError, ChromeError } from '../cdp.mjs';

const USAGE = `Usage:
  bar --list                                   types and their references
  bar <type> [--project dir] [--ground light|mid|dark] [--json]
                                               the bar for a type: your liked references first, then the library;
                                               --ground puts references on the direction's ground first
  bar compare <build url|file> --refs <a,b> [--type <type>] [--out dir] [--settle ms] [--json]
                                               shoot the build and references side by side (refs: URLs or library names)`;

export async function run(argv) {
  const { flags, positionals } = parseArgs(argv, { string: ['project', 'refs', 'type', 'out', 'settle', 'ground'], boolean: ['json', 'list'] });
  if (flags.list) {
    const l = listBar();
    if (flags.json) console.log(JSON.stringify(l, null, 2));
    else console.log(l.map((t) => `${t.type.padEnd(10)} ${t.top.length ? `top: ${t.top.join(', ')}; ` : ''}${t.refs.length ? t.refs.join(', ') : '(missing)'}`).join('\n'));
    return l.every((t) => t.refs.length) ? 0 : 1;
  }
  const [first, ...rest] = positionals;
  if (!first) { console.error(USAGE); return 2; }
  if (first === 'compare') return compare(rest[0], flags);
  const type = resolveType(first);
  if (!type) { console.error(`bar: unknown type "${first}". Types: ${BAR_TYPES.join(', ')}. Also accepted: ${Object.keys(BAR_ALIASES).join(', ')}`); return 2; }
  if (flags.ground && !GROUNDS.includes(flags.ground)) { console.error(`bar: --ground is one of ${GROUNDS.join(', ')}`); return 2; }
  const bar = barFor(type, { projectDir: flags.project || process.cwd(), ground: flags.ground });
  if (flags.json) { console.log(JSON.stringify(bar, null, 2)); return 0; }
  const out = [`# The bar: ${bar.title}${type !== first.toLowerCase() ? ` (nearest type for "${first}")` : ''}`, '', bar.intro, '', bar.weak ? `Weak versions do: ${bar.weak}` : '', ''];
  for (const r of bar.refs) {
    const g = groundOf(r);
    out.push(`## ${r.name}${r.layer !== 'base' ? `  [${r.layer === 'top' ? 'top tier' : r.layer}${r.love ? ', ♥' : r.score ? `, ${r.score}/5` : ''}]` : ''}${g ? `  (${g} ground)` : ''}`, r.url || '(described in words; no public page)');
    if (r.layer === 'top') { for (const k of ['Bar for', 'Signature move', 'Borrow']) if (r.fields[k]) out.push(`- ${k}: ${r.fields[k]}`); }
    else if (r.layer === 'base') { for (const k of ['Signature move', 'Borrow']) if (r.fields[k]) out.push(`- ${k}: ${r.fields[k]}`); }
    else { if (r.why) out.push(`- Why: ${r.why}`); if (r.borrow) out.push(`- Borrow: ${r.borrow}`); }
    out.push('');
  }
  const spread = GROUNDS.map((x) => `${bar.refs.filter((r) => groundOf(r) === x).length} ${x}`).join(', ');
  out.push(`Grounds in this bar: ${spread}. Pick references on the direction's ground (style.md), not the first famous one.`);
  out.push(`Full analysis: skills/director/references/bar/${type}.md${bar.refs.some((r) => r.layer === 'top') ? ' and bar/top.md (top tier)' : ''}`);
  console.log(out.join('\n'));
  return 0;
}

async function compare(target, flags) {
  if (!target || !flags.refs) { console.error(USAGE); return 2; }
  const type = flags.type ? resolveType(flags.type) : null;
  const lib = type ? barFor(type, { projectDir: flags.project || process.cwd() }).refs : [];
  const refs = [];
  for (const item of flags.refs.split(',').map((s) => s.trim()).filter(Boolean)) {
    if (/^https?:\/\//i.test(item)) { refs.push({ name: lib.find((r) => r.url === item)?.name || item, url: item }); continue; }
    const hit = lib.find((r) => r.name.toLowerCase() === item.toLowerCase());
    if (!hit) { console.error(`bar compare: "${item}" is not a URL${type ? ` or a ${type} reference name` : ' (pass --type to use library names)'}`); return 2; }
    if (!hit.url) { console.error(`bar compare: "${hit.name}" is described in words only (no public page); judge against its description in bar/top.md`); return 2; }
    refs.push({ name: hit.name, url: hit.url });
  }
  if (refs.length > 3) { console.error('bar compare: at most 3 references'); return 2; }
  const outDir = defaultOut('bar', { out: flags.out, project: flags.project });
  try {
    const { barCompare } = await import('../bar-compare.mjs');
    const settle = flags.settle === undefined ? undefined : Number(flags.settle);
    if (settle !== undefined && !(settle >= 0 && settle <= 30000)) { console.error('bar compare: --settle is milliseconds, 0-30000'); return 2; }
    const r = await barCompare(target, refs, { outDir, ...(settle !== undefined && { settleMs: settle }) });
    const ok = r.refs.filter((x) => x.page);
    if (flags.json) console.log(JSON.stringify(r, null, 2));
    else {
      console.log(`bar compare: sheet ${r.sheet}`);
      console.log(`build: ${r.build.page}${r.build.images.total - r.build.images.loaded ? ` (${r.build.images.total - r.build.images.loaded} of ${r.build.images.total} images did not load)` : ''}`);
      for (const x of r.refs) console.log(x.page ? `ref: ${x.name} ${x.page}` : `ref failed: ${x.name} (${x.url}): ${x.error}`);
    }
    if (!ok.length) { console.error('bar compare: no reference could be captured; judge against the written analysis instead'); return 2; }
    return 0;
  } catch (e) {
    if (e instanceof TargetError || e instanceof ChromeError) { console.error(`bar compare not run: ${e.message}`); return 2; }
    throw e;
  }
}

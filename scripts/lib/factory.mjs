// The pattern factory: scaffold a pattern from a spec, check it against the build checklist, prepare and record the
// pattern-anchor judge, promote judged patterns into the library, track batches (rates) and the coverage map.
// Patterns are built in a staging folder (outside the library, so the library's tests stay green) and promoted only
// after the judge (agents/judge.md, isolated-demo rule) gives 4 or more.
import { spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { indexTable, loadPatterns, PATTERNS_DIR, validatePattern } from './patterns.mjs';
import { admitConfig, admitDecision, novelty, principlesMarkdown, PRINCIPLES_FILE, whyItWorks } from './admit.mjs';
import { capCheapCore } from './caps.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(HERE, '..', '..');
export const TEMPLATE_DIR = join(HERE, 'factory-template');
export const TAXONOMY = join(PATTERNS_DIR, 'taxonomy.json');
export const LEDGER = join(ROOT, 'evals', 'ledger', 'patterns.jsonl');
export const STAGING = join(ROOT, 'artifacts', 'pattern-factory', 'staging');
export const NAME_RE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
// Factory budgets (stricter than the library's 600 KB so a 24-pattern gallery stays under the 16 MiB project-file cap).
export const FACTORY = { assetsKB: 450, skeletonAssetsKB: 600, minPresets: 2, keepAt: 4 };
const readJson = (p, d = null) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return d; } };
const pascal = (s) => s.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join('');

// "a:light,b:dark" → [{id:'a', theme:'light', label:'A'}, ...]
export function parsePresets(spec = 'editorial:light,technical:dark') {
  return String(spec).split(',').map((x) => x.trim()).filter(Boolean).map((x) => {
    const [id, theme = 'light'] = x.split(':');
    return { id, theme: theme === 'dark' ? 'dark' : 'light', label: id.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()) };
  });
}

// A short class prefix for the pattern root: initials of the words, made unique against the library and staging.
export function prefixFor(name, taken = new Set()) {
  const words = name.split('-');
  const cands = [words.map((w) => w[0]).join(''), words.map((w) => w.slice(0, 2)).join(''), name.replace(/-/g, '').slice(0, 4), name.replace(/-/g, '')];
  for (const c of cands) if (c.length >= 2 && !taken.has(c)) return c;
  return name.replace(/-/g, '');
}
function takenPrefixes(dirs) {
  const out = new Set();
  for (const d of dirs) for (const p of loadPatterns(d)) { const r = p.meta.contract?.root || ''; if (/^\.[\w-]+$/.test(r)) out.add(r.slice(1)); }
  return out;
}

// Scaffold <dir>/<name>/ from the template (and the spec, when a spec folder is given).
export function scaffold(name, { dir = STAGING, family = '', slot = '', presets, title, summary, specDir } = {}) {
  if (!NAME_RE.test(name)) throw new Error(`pattern name "${name}" must be kebab-case`);
  const target = join(dir, name);
  if (existsSync(join(target, 'pattern.json'))) throw new Error(`${target} already has a pattern (resume it, never redo)`);
  if (existsSync(join(PATTERNS_DIR, name))) throw new Error(`the library already has ${name}`);
  const ps = parsePresets(presets);
  if (ps.length < FACTORY.minPresets) throw new Error(`give at least ${FACTORY.minPresets} presets (--presets a:light,b:dark)`);
  const prefix = prefixFor(name, takenPrefixes([PATTERNS_DIR, dir]));
  const vars = {
    name, prefix, family, slot, title: title || name.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()),
    summary: summary || '<one sentence: what a visitor sees and does>', initName: `init${pascal(name)}`,
    presetThemes: JSON.stringify(Object.fromEntries(ps.map((p) => [p.id, p.theme]))), preset2: ps[1].id,
    presetList: ps.map((p) => `\`${p.id}\` (${p.theme})`).join(', '),
  };
  const fill = (s) => s.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in vars ? vars[k] : m));
  mkdirSync(join(target, 'assets'), { recursive: true });
  for (const f of ['demo.html', 'pattern.css', 'pattern.js', 'README.md']) writeFileSync(join(target, f), fill(readFileSync(join(TEMPLATE_DIR, f), 'utf8')));
  const meta = {
    name, title: vars.title, summary: vars.summary, family, slots: slot ? [slot] : [], covers: [slot || name], tags: [], types: [],
    inspiredBy: [], libraries: [], motion: 'calm', phone: 'full',
    presets: ps.map((p) => ({ id: p.id, label: p.label, theme: p.theme, brief: '<the kind of brief this preset serves>' })),
    fingerprint: { copy: [], colors: [], fonts: [], assets: [] },
    contract: {
      root: `.${prefix}`, slots: [], tokens: [], perBrand: [],
      motion: { allowed: [], reduced: '', owns: [] },
      budget: { assetsKB: 0, longTaskMs: 0, droppedPct: 0, webgl: false, notes: '' },
      globals: { css: [], scroll: 'native', js: [`window.${vars.initName}(opts) → { destroy() }`] },
      layout: { firstScreen: false, pinVh: 0, signature: false, z: [0, 1], productUi: family === 'product-ui' },
    },
  };
  writeFileSync(join(target, 'pattern.json'), JSON.stringify(meta, null, 2) + '\n');
  if (specDir) {
    mkdirSync(specDir, { recursive: true });
    if (!existsSync(join(specDir, 'SPEC.md'))) writeFileSync(join(specDir, 'SPEC.md'), fill(readFileSync(join(TEMPLATE_DIR, 'SPEC.md'), 'utf8')));
  }
  return { dir: target, prefix, initName: vars.initName, presets: ps };
}

// The factory checklist on top of the library's validate: presets, destroy(), slot in the taxonomy, asset budget,
// phone and mount handling written down. Static: no browser.
export function factoryProblems(p, { taxonomy = readJson(TAXONOMY, { families: [] }) } = {}) {
  const probs = [];
  const m = p.meta || {};
  const read = (f) => (existsSync(join(p.dir, f)) ? readFileSync(join(p.dir, f), 'utf8') : '');
  const css = read('pattern.css'), js = read('pattern.js'), demo = read('demo.html');
  const ps = Array.isArray(m.presets) ? m.presets : [];
  if (ps.length < FACTORY.minPresets) probs.push(`presets: at least ${FACTORY.minPresets} contrasting style presets in pattern.json ("presets": [{id, label, theme, brief}])`);
  for (const pr of ps) {
    if (!pr.id || !['light', 'dark'].includes(pr.theme)) probs.push(`preset ${pr.id || '?'}: needs id and theme light|dark`);
    else if (pr !== ps[0] && !new RegExp(`data-preset=["']?${pr.id}["']?\\]`).test(css)) probs.push(`preset ${pr.id}: no html[data-preset="${pr.id}"] block in pattern.css (presets are tokens on the root)`);
    if (!pr.brief || /^</.test(pr.brief)) probs.push(`preset ${pr.id || '?'}: say which brief it serves (brief)`);
  }
  if (ps.length && !/data-preset|dataset\.preset/.test(demo)) probs.push('demo.html: the head script must set html[data-preset] from ?preset= (see the template)');
  if (!/\bdestroy\s*\(/.test(js)) probs.push('pattern.js: the init function returns { destroy() } that removes listeners, observers, timers and frame loops');
  const slots = new Set((taxonomy.families || []).flatMap((f) => f.slots.map((s) => s.id)));
  const fams = new Set((taxonomy.families || []).map((f) => f.id));
  if (!fams.has(m.family)) probs.push(`family "${m.family || ''}" is not a taxonomy family (${[...fams].join(', ')})`);
  if (!Array.isArray(m.slots) || !m.slots.length || m.slots.some((s) => !slots.has(s))) probs.push(`slots: name the taxonomy slot(s) it fills (${(m.slots || []).filter((s) => !slots.has(s)).join(', ') || 'none given'} not in taxonomy.json)`);
  const ad = join(p.dir, 'assets');
  const kb = existsSync(ad) ? readdirSync(ad).reduce((s, f) => s + statSync(join(ad, f)).size, 0) / 1024 : 0;
  const cap = m.family === 'skeletons' ? FACTORY.skeletonAssetsKB : FACTORY.assetsKB;
  if (kb > cap) probs.push(`assets ${Math.round(kb)} KB: the factory budget is ${cap} KB (galleries carry every batch)`);
  if (m.family === 'skeletons' && !(m.skeleton && Array.isArray(m.skeleton.sections) && m.skeleton.sections.length >= 3 && m.skeleton.sections.every((x) => x.id && Array.isArray(x.swap)))) probs.push('skeleton: pattern.json needs skeleton.sections [{id, role, swap: [taxonomy slots], pattern}] (3+), so compose can swap moves in');
  if (m.family === 'skeletons') {
    const a = (m.skeleton && m.skeleton.adapt) || {};
    const miss = ['type', 'palette', 'imagery', 'move'].filter((k) => !(a.changes && a.changes[k]));
    if (miss.length || !Array.isArray(a.fixed) || !a.fixed.length) probs.push(`skeleton: pattern.json needs skeleton.adapt {changes: {type, palette, imagery, move}, fixed: [what must not change]} (missing ${[...miss, ...(Array.isArray(a.fixed) && a.fixed.length ? [] : ['fixed'])].join(', ')})`);
  }
  if (/<[^>]+>/.test(m.summary || '') || /^</.test(m.summary || '')) probs.push('summary is still the template placeholder');
  const readme = p.readme || '';
  if (/<(?:site or work|briefs this serves|the mechanics|tokens and limits)/.test(readme)) probs.push('README still has template placeholders');
  if (!/\*\*Presets:?\*\*/.test(readme)) probs.push('README needs a **Presets:** line');
  const why = whyItWorks(readme);
  if (!why) probs.push('README needs a "## Why it works" section with a **Principle:** line (the transferable principle, not a description), **Surprise:** and **Generic version it avoids:**');
  else if (!why.surprise || /^</.test(why.surprise)) probs.push('README "Why it works" needs a **Surprise:** line (the one memorable, non-default decision)');
  return probs;
}

// Everything static at once: the library validate plus the factory checklist.
export function staticProblems(p) { return [...validatePattern(p), ...factoryProblems(p)]; }

// Runtime gates per preset (Chrome): mount (hidden then shown, resize, canvases), the opening, the scroll scrub.
// Each runs the existing cli command on the demo with ?preset=<id>; results go to <out>/<preset>-<gate>.txt.
export function runtimeGates(p, { out, gates = ['mount', 'opening', 'scroll'], env = process.env } = {}) {
  mkdirSync(out, { recursive: true });
  const cli = join(ROOT, 'scripts', 'cli.mjs');
  const res = [];
  const presets = (p.meta.presets || [{ id: '', theme: 'light' }]);
  for (const pr of presets) {
    const url = pathToFileURL(p.demo).href + (pr.id ? `?preset=${pr.id}` : '');
    for (const g of gates) {
      // --motion (something must visibly move ~2 s after load) only for showcase patterns: on an interaction-led or
      // calm pattern it pushed builders to add idle drift loops just to pass, which is motion that serves nothing.
      const argv = g === 'mount' ? ['mount', url, ...(p.meta.motion === 'showcase' ? ['--motion'] : []), '--out', join(out, `${pr.id}-mount`)] : g === 'opening' ? ['motion', url, '--opening'] : g === 'scroll' ? ['scroll', url, '--samples', '10'] : [g, url];
      const t0 = Date.now();
      // Chrome failing to start on a loaded machine is not a verdict on the page: retry up to twice after a pause.
      let r, text;
      for (let a = 0; a < 3; a++) {
        r = spawnSync(process.execPath, [cli, ...argv], { encoding: 'utf8', env, timeout: 240000 });
        text = `${r.stdout || ''}${r.stderr || ''}`;
        if (r.status === 0 || !/Chrome did not start/i.test(text)) break;
        spawnSync('sleep', [String(10 + a * 10)]);
      }
      writeFileSync(join(out, `${pr.id || 'default'}-${g}.txt`), text);
      const fails = text.split('\n').filter((l) => /^\s*(FAIL|✗)|\bfail(ed)?\b:/i.test(l)).slice(0, 6);
      res.push({ preset: pr.id, gate: g, status: r.status, ok: r.status === 0, ms: Date.now() - t0, fails });
    }
  }
  return res;
}

// The judge's folder for one pattern: brief.md (isolated-demo mode, the calibration files, the presets), and
// contact sheets per preset at 1440/1024/390 made with evals/judge-look.mjs so the judge agent starts from them.
export function prepareJudge(p, { out, sheets = true, env = process.env } = {}) {
  mkdirSync(out, { recursive: true });
  const look = join(ROOT, 'evals', 'judge-look.mjs');
  const made = [];
  const skel = p.meta.family === 'skeletons';
  const stretchIds = skel ? ((p.meta.skeleton && p.meta.skeleton.sections) || []).map((x) => x.id) : [];
  if (sheets) for (const pr of p.meta.presets || []) {
    const url = pathToFileURL(p.demo).href + `?preset=${pr.id}`;
    const r = spawnSync(process.execPath, [look, url, '--out', out, '--tag', pr.id], { encoding: 'utf8', env, timeout: 600000 });
    made.push({ preset: pr.id, status: r.status, out: (r.stdout || '').trim().split('\n').slice(-4).join(' | '), err: (r.stderr || '').slice(-300) });
    if (skel) {
      const s2 = spawnSync(process.execPath, [look, url, '--out', out, '--tag', pr.id, '--stretches'], { encoding: 'utf8', env, timeout: 900000 });
      made.push({ preset: pr.id, stretches: true, status: s2.status, out: (s2.stdout || '').trim().split('\n').slice(-3).join(' | '), err: (s2.stderr || '').slice(-300) });
    }
  }
  const cal = readdirSync(join(ROOT, 'evals', 'judge-calibration')).filter((f) => /^patterns-.*\.json$/.test(f)).map((f) => `evals/judge-calibration/${f}`);
  const presets = (p.meta.presets || []).map((x) => `- \`${x.id}\` (${x.theme}): ${x.brief}. Open: \`${pathToFileURL(p.demo).href}?preset=${x.id}\``).join('\n');
  const brief = `# Judge brief: pattern demo \`${p.name}\`

Mode: **Solo mode, isolated pattern demo** (agents/judge.md, hard rule 6). One move on sample content: judge the move and its
material, not missing page parts. Score on the overall impression; if your own note ends in "fine tuning needed", that is 5.
Calibration (read these and only these): ${cal.join(', ')}; the rater's other pattern verdicts are in the same files.
Also read skills/director/references/bar/top.md.

Pattern: **${p.meta.title}** — ${p.meta.summary}
Family / slot: ${p.meta.family} / ${(p.meta.slots || []).join(', ')}
Demo file: ${p.demo}
Presets (two contrasting looks of the same pattern; it must hold in both — score the pattern, and say if one preset is weaker):
${presets}

Contact sheets already made (open every one with Read): ${out}/<preset>-desktop.png, -laptop.png, -phone.png and the controls JSON.
Then use it yourself: click through the core interaction (judge-look --do), run \`node scripts/cli.mjs mount <demo url> --motion --out ${out}/mount\`.
Stay blind: do not read git history, other judges' output or builder notes (artifacts/pattern-factory/specs/).

Admission is automatic on your score (5+ kept, 4 candidate, below 4 dropped), so be the rater, not a friend. Two checks
decide admission besides the score (agents/judge.md, rule 6):
- **Surprise:** would a design-literate viewer find something here they did not expect? Name the one memorable,
  non-default decision in \`surprise\`. A 5 needs one; a tidy, expected section caps at 4. Leave it "" if there is none.
- **Cheap core material:** a primitive or "plastic" 3D model, clipart or an icon grid where the subject should be
  shown, faked or stand-in photos, or a recolour that comes out muddy or unnatural (real, licensed photos with one
  consistent grade are fine): name it in \`cheapCore\` ("" when there is none). It caps the demo at 2.
- **Generic:** go down skills/director/references/ai-patterns.md and skills/director/references/slop-list.md. Any AI-look
  or template signal you can see goes in \`aiLook\` (empty list when clear). Any signal blocks admission.

${skel ? `
**Whole-page skeleton: judge every stretch as its own pattern.** The page is only as good as its weakest stretch, so
score each stretch (\`data-stretch\` sections: ${stretchIds.join(', ') || 'see the demo'}) on its own at 1440, 1024 and 390, as
if it were an isolated pattern demo: the in-between ones (intro, proof, index, about, footer) and the joins between
stretches count as much as the hero. Stretch sheets: ${out}/<preset>-stretch-<id>.png (open every one). A stretch that
is merely competent filler is a 3-4. The page \`score\` cannot exceed the lowest stretch; add
\`"stretches": { "<id>": { "score": 5, "weakest": "<preset or both>", "note": "..." }, ... }\` and \`"joins": "..."\`.
` : ''}
Write \`${join(out, 'judge-solo.json')}\`:
{ "score": 4, "presets": { "<id>": 4, "<id>": 3 }, "flaws": ["heaviest first", "...", "..."], "good": ["..."], "note": "the rater's blunt voice, 1-3 sentences", "fineTuning": "what is left if 5", "surprise": "the non-default decision, or empty", "aiLook": [], "cheapCore": "", "mount": "clean|<finding>", "looked": ["..."] }
Final message: the score and the note, two lines.
`;
  writeFileSync(join(out, 'brief.md'), brief);
  return { out, brief: join(out, 'brief.md'), sheets: made };
}

// Record a judge result and decide admission (scripts/lib/admit.mjs): gates (verify's gates.json), the generic check,
// the surprise criterion, the novelty check against the library, then the thresholds in admit.json (kept 5+,
// candidate 4 until spot checks tighten them). Writes the rating and a judge/admit block into pattern.json and a
// ledger line (rates, judge distribution and admission counts come from the ledger).
export const GATES_DIR = join(ROOT, 'artifacts', 'pattern-factory', 'gates');
export function readGates(name, { gatesDir = GATES_DIR } = {}) {
  const g = readJson(join(gatesDir, name, 'gates.json'));
  if (!g) return { ok: false, problems: [`no verify result (run patterns verify ${name})`] };
  const problems = [...(g.static || []), ...(g.gates || []).filter((x) => !x.ok).map((x) => `${x.gate} ${x.preset}`)];
  return { ok: !problems.length, problems };
}
export function recordJudge(p, { file, batch = '', ledger = LEDGER, minutes, gates, lib = loadPatterns(PATTERNS_DIR), config = admitConfig() } = {}) {
  const j0 = readJson(file);
  if (!j0 || !Number.isInteger(j0.score)) throw new Error(`${file}: no integer score`);
  // Cheap core material (a primitive or plastic 3D model, clipart, an icon grid, faked or stand-in photos, a muddy recolour) caps the
  // demo at 2 whatever its idea, so it is dropped (caps.mjs).
  const cap = capCheapCore(j0.score, j0.cheapCore); const j = cap.capped ? { ...j0, score: cap.score, flaws: [`cheap core material: ${cap.cheap}`, ...(j0.flaws || [])] } : j0;
  const g = gates || readGates(p.name);
  const d = admitDecision(p, j, { gates: g, lib: lib.filter((x) => x.name !== p.name), config });
  const meta = readJson(join(p.dir, 'pattern.json'));
  const status = d.status === 'variant' ? (d.score >= config.keptMin ? 'kept' : 'candidate') : d.status;
  if (status !== 'dropped') meta.rating = { score: d.score, scale: 7, by: 'judge', status };
  else delete meta.rating;
  if (d.status === 'variant') meta.variantOf = d.variantOf; else delete meta.variantOf;
  meta.judge = { score: d.score, raw: d.raw, note: j.note || '', presets: j.presets || {}, flaws: (j.flaws || []).slice(0, 3), surprise: d.surprise, generic: d.generic, date: new Date().toISOString().slice(0, 10) };
  meta.admit = { status: d.status, reason: d.reason, nearest: d.nearest ? { name: d.nearest.name, structure: d.nearest.structure, motion: d.nearest.motion, look: d.nearest.look } : null, thresholds: d.thresholds };
  writeFileSync(join(p.dir, 'pattern.json'), JSON.stringify(meta, null, 2) + '\n');
  mkdirSync(dirname(ledger), { recursive: true });
  const line = { t: new Date().toISOString(), event: 'judged', batch, name: p.name, family: meta.family, slots: meta.slots, score: d.score, raw: d.raw, status, admit: d.status, reason: d.reason, variantOf: d.variantOf || null, note: j.note || '', minutes: minutes ?? null };
  appendFileSync(ledger, JSON.stringify(line) + '\n');
  return line;
}

// Copy an admitted pattern from staging into the library, leaving builder files behind. A variant goes into its
// parent's variants/ folder and is listed in the parent's pattern.json "variants". Dropped patterns never enter.
const BUILDER_FILES = /(^|\/)(?:\.[^/]*|PROGRESS\.md|SPEC\.md|NOTES\.md|sheets|node_modules)$/;
export function promote(name, { from = STAGING, to = PATTERNS_DIR, batch = '', ledger = LEDGER } = {}) {
  const src = join(from, name);
  const meta = readJson(join(src, 'pattern.json'));
  if (!meta) throw new Error(`${src}: no pattern.json`);
  if (!meta.rating) throw new Error(`${name}: not admitted (${meta.admit?.reason || `judge ${meta.judge?.score ?? 'none'}`})`);
  if (meta.variantOf) {
    const parentDir = join(to, meta.variantOf);
    const pm = readJson(join(parentDir, 'pattern.json'));
    if (!pm) throw new Error(`${name}: variant of ${meta.variantOf}, which is not in the library`);
    const dst = join(parentDir, 'variants', name);
    if (existsSync(dst)) rmSync(dst, { recursive: true, force: true });
    cpSync(src, dst, { recursive: true, filter: (s) => !BUILDER_FILES.test(s.slice(src.length)) });
    pm.variants = [...(pm.variants || []).filter((v) => v.name !== name), { name, title: meta.title, summary: meta.summary, path: `variants/${name}/demo.html`, score: meta.rating.score, status: meta.rating.status, batch }];
    writeFileSync(join(parentDir, 'pattern.json'), JSON.stringify(pm, null, 2) + '\n');
    appendFileSync(ledger, JSON.stringify({ t: new Date().toISOString(), event: 'promoted', batch, name, score: meta.rating.score, status: 'variant', variantOf: meta.variantOf }) + '\n');
    return { dst, problems: validatePattern(loadPatterns(to).find((x) => x.name === meta.variantOf)), variantOf: meta.variantOf };
  }
  const dst = join(to, name);
  if (existsSync(dst)) rmSync(dst, { recursive: true, force: true });
  cpSync(src, dst, { recursive: true, filter: (s) => !BUILDER_FILES.test(s.slice(src.length)) });
  const probs = validatePattern(loadPatterns(to).find((x) => x.name === name));
  appendFileSync(ledger, JSON.stringify({ t: new Date().toISOString(), event: 'promoted', batch, name, score: meta.rating.score, status: meta.rating.status }) + '\n');
  return { dst, problems: probs };
}

// After any admission or demotion: the library README index, TAXONOMY.md and principles.md.
export function refreshLibraryDocs({ dir = PATTERNS_DIR } = {}) {
  const lib = loadPatterns(dir);
  const readmeP = join(dir, 'README.md');
  if (existsSync(readmeP)) {
    const r = readFileSync(readmeP, 'utf8');
    const m = /(<!-- index:start -->)[\s\S]*?(<!-- index:end -->)/.exec(r);
    if (m) writeFileSync(readmeP, r.replace(m[0], `${m[1]}\n${indexTable(lib)}\n${m[2]}`));
  }
  const cov = coverage({ lib });
  writeFileSync(join(dir, 'TAXONOMY.md'), coverageMarkdown(cov) + '\n');
  const pr = principlesMarkdown(lib);
  writeFileSync(dir === PATTERNS_DIR ? PRINCIPLES_FILE : join(dir, 'principles.md'), pr.md);
  return { coverage: `${cov.filled}/${cov.total}`, principles: pr.count, missing: pr.missing };
}

// Coverage: taxonomy slots against what the library (and optionally staging) fills.
export function coverage({ taxonomy = readJson(TAXONOMY, { families: [] }), lib = loadPatterns(PATTERNS_DIR), staged = [] } = {}) {
  const fill = new Map();
  for (const p of lib) for (const s of p.meta.slots || []) (fill.get(s) || fill.set(s, []).get(s)).push(p.name);
  const st = new Map();
  for (const p of staged) for (const s of p.meta.slots || []) (st.get(s) || st.set(s, []).get(s)).push(p.name);
  const fams = taxonomy.families.map((f) => {
    const slots = f.slots.map((s) => {
      const by = [...new Set([...(s.filledBy || []).filter((n) => lib.some((p) => p.name === n)), ...(fill.get(s.id) || [])])];
      return { ...s, by, staged: st.get(s.id) || [], state: by.length ? 'filled' : (st.get(s.id) || []).length ? 'staged' : s.batch ? `batch ${s.batch}` : 'gap' };
    });
    return { id: f.id, title: f.title, why: f.why, slots, filled: slots.filter((s) => s.state === 'filled').length, total: slots.length };
  });
  const total = fams.reduce((a, f) => a + f.total, 0), filled = fams.reduce((a, f) => a + f.filled, 0);
  return { families: fams, total, filled, pct: total ? Math.round((filled / total) * 100) : 0 };
}

export function coverageMarkdown(cov) {
  const L = ['# Pattern taxonomy and coverage', '',
    'Generated from `taxonomy.json` by `node scripts/cli.mjs patterns coverage --write`. Edit the JSON, never this table.',
    'A slot is **filled** when a library pattern names it in its `pattern.json` `slots` (rated kept or candidate); **staged** when a',
    'pattern is being built or judged in the factory; **batch N** when it is planned; **gap** otherwise. Style tags keep the',
    'library from one house look: every family needs light, mid and dark slots and more than one character.', '',
    `**${cov.filled} of ${cov.total} slots filled (${cov.pct}%).**`, '',
    '| Family | Filled | Slots |', '|---|---|---|',
    ...cov.families.map((f) => `| ${f.title} | ${f.filled}/${f.total} | ${f.slots.filter((s) => s.state !== 'filled').length} open |`), ''];
  for (const f of cov.families) {
    L.push(`## ${f.title}`, '', f.why ? `_${f.why}._` : '', '', '| Slot | What | Style | State |', '|---|---|---|---|');
    for (const s of f.slots) L.push(`| \`${s.id}\` | ${s.title} | ${(s.style || []).join(', ')} | ${s.state === 'filled' ? `filled: ${s.by.join(', ')}` : s.state === 'staged' ? `staged: ${s.staged.join(', ')}` : s.state} |`);
    L.push('');
  }
  return L.join('\n').replace(/\n{3,}/g, '\n\n');
}

// Batch status: one row per pattern of a batch file ({id, patterns:[{name, family, slot, presets}]}).
export function batchStatus(batch, { staging = STAGING, lib = PATTERNS_DIR, ledger = LEDGER } = {}) {
  const lines = existsSync(ledger) ? readFileSync(ledger, 'utf8').trim().split('\n').filter(Boolean).map((l) => readJson2(l)).filter(Boolean) : [];
  return batch.patterns.map((b) => {
    const inLib = existsSync(join(lib, b.name, 'pattern.json'));
    const dir = inLib ? join(lib, b.name) : join(staging, b.name);
    const meta = readJson(join(dir, 'pattern.json'));
    const judged = lines.filter((l) => l.name === b.name && l.event === 'judged').pop();
    let stage = 'spec';
    if (meta) stage = 'building';
    if (meta && meta.summary && !/^</.test(meta.summary) && existsSync(join(dir, 'demo.html'))) {
      const p = loadPatterns(dirname(dir)).find((x) => x.name === b.name);
      stage = p && !staticProblems(p).length ? 'static-ok' : 'building';
    }
    if (judged) stage = judged.status === 'dropped' ? 'dropped' : 'judged';
    if (inLib) stage = 'promoted';
    return { name: b.name, family: b.family, slot: b.slot, stage, score: judged ? judged.score : null, note: judged ? judged.note : '' };
  });
}
const readJson2 = (s) => { try { return JSON.parse(s); } catch { return null; } };

// Rates for a batch from its ledger lines and the batch start: patterns per hour, minutes per pattern, distribution.
export function batchRates(batchId, { ledger = LEDGER, start } = {}) {
  const lines = existsSync(ledger) ? readFileSync(ledger, 'utf8').trim().split('\n').map(readJson2).filter((l) => l && l.batch === String(batchId) && l.event === 'judged') : [];
  const last = new Map(); for (const l of lines) last.set(l.name, l);
  const judged = [...last.values()];
  const dist = {}; for (const l of judged) dist[l.score] = (dist[l.score] || 0) + 1;
  const kept = judged.filter((l) => l.score >= FACTORY.keepAt);
  const t0 = start ? Date.parse(start) : Math.min(...judged.map((l) => Date.parse(l.t)));
  const t1 = Math.max(...judged.map((l) => Date.parse(l.t)));
  const hours = judged.length ? Math.max((t1 - t0) / 3.6e6, 1e-6) : 0;
  const admission = { kept: 0, candidate: 0, variant: 0, dropped: 0 };
  for (const l of judged) admission[l.admit || l.status] = (admission[l.admit || l.status] || 0) + 1;
  const dropReasons = judged.filter((l) => (l.admit || l.status) === 'dropped').map((l) => ({ name: l.name, reason: l.reason || l.note }));
  return { admission, dropReasons, judged: judged.length, kept: kept.length, dist, hours: +hours.toFixed(2), perHour: hours ? +(kept.length / hours).toFixed(2) : 0, minutesPerPattern: kept.length ? +((hours * 60) / kept.length).toFixed(1) : null, mean: judged.length ? +(judged.reduce((s, l) => s + l.score, 0) / judged.length).toFixed(2) : null };
}

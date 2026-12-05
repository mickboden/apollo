// `cli.mjs patterns new|verify|judge|promote|batch|coverage|gallery`: the pattern factory (scripts/lib/factory.mjs,
// process and checklist in skills/screens/patterns/FACTORY.md).
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from '../args.mjs';
import { loadPatterns, PATTERNS_DIR } from '../patterns.mjs';
import { batchRates, batchStatus, coverage, coverageMarkdown, GATES_DIR, LEDGER, promote, prepareJudge, recordJudge, refreshLibraryDocs, ROOT, runtimeGates, scaffold, STAGING, staticProblems, TAXONOMY } from '../factory.mjs';
import { ADMIT_FILE, admitConfig, calibrate, novelty, offerFromJob, pickSpotChecks, principlesMarkdown, PRINCIPLES_FILE, saveScout, scoutAdd, scoutQueue, scoutRank } from '../admit.mjs';

export const FACTORY_SUBS = new Set(['new', 'verify', 'judge', 'promote', 'admit', 'batch', 'coverage', 'gallery', 'spot', 'calibrate', 'scout', 'principles', 'novelty']);
export const FACTORY_USAGE = `Factory (build in staging, judge, promote; process in skills/screens/patterns/FACTORY.md):
  patterns new <name> --family f --slot s [--presets a:light,b:dark] [--title t] [--spec <dir>] [--dir <staging>]
                                                 scaffold a pattern (demo with presets, pattern.css/js with destroy(), README, pattern.json)
  patterns verify <name> [--dir <staging>] [--static] [--out <dir>] [--json]
                                                 the build checklist: validate + presets, destroy(), taxonomy slot, asset budget; then
                                                 per preset in Chrome: mount (hidden then shown, resize), opening, scroll scrub
  patterns judge <name> [--dir <staging>] --out <dir> [--no-sheets]   prepare the pattern-anchor judge (brief + sheets per preset)
  patterns judge <name> --record <judge-solo.json> [--batch id] [--minutes n]   write the judge's score (kept 5+, candidate 4, dropped <4)
  patterns promote <name> [--dir <staging>] [--batch id]   copy a judged (≥ 4) pattern into the library; then patterns index --write
  patterns batch <batch.json> [--rates] [--start iso] [--json]        a batch's stages, scores and rates
  patterns coverage [--staged] [--write] [--json]  the taxonomy coverage map (--write regenerates TAXONOMY.md)
  patterns admit <name> --record <judge-solo.json> [--batch id] [--dir <staging>]
                                                 auto-admission: record the judge, decide (gates, generic, surprise, novelty,
                                                 thresholds in admit.json) → kept / candidate / variant / dropped (reason
                                                 logged), promote, refresh README index, TAXONOMY.md and principles.md
  patterns gallery [--dir d] [--only a,b] [--batch-file f] --out <file> [--id label]   the rater's gallery with presets,
                                                 judge pre-fill (blue) and the batch's spot checks first
  patterns spot <batch.json> [--n 5]             mark ~5 random judged patterns of a batch as spot checks (seeded, stable)
  patterns calibrate --ratings <export.txt> [--batch-file f] [--apply]   the rater's spot-check scores against the judge:
                                                 offset, demotions, tighter thresholds when the judge runs > 0.5 kind
  patterns scout [--add "<move>" --slot s --family f --url u --kind reference|gallery|job --licence l --why w]
                 [--from-job <judge.json> --page <file> --move "<move>"] [--json]   the scout queue ranked by coverage gaps
  patterns principles [--write]                  collect every README "Why it works" into principles.md
  patterns novelty <name> [--dir d]              nearest library patterns by structure, motion and look (variant check)`;

export async function run(argv) {
  const { flags, positionals } = parseArgs(argv, { string: ['family', 'slot', 'presets', 'title', 'spec', 'dir', 'out', 'record', 'batch', 'minutes', 'start', 'only', 'batch-file', 'id', 'summary', 'ratings', 'n', 'add', 'url', 'kind', 'licence', 'why', 'from-job', 'page', 'move'], boolean: ['json', 'static', 'no-sheets', 'rates', 'write', 'staged', 'apply'] });
  const [sub, arg] = positionals;
  const dir = resolve(flags.dir || STAGING);
  const find = (name) => loadPatterns(dir).find((x) => x.name === name) || loadPatterns(PATTERNS_DIR).find((x) => x.name === name);
  const out = (o, text) => console.log(flags.json ? JSON.stringify(o, null, 2) : text);
  if (sub === 'new') {
    if (!arg || !flags.family || !flags.slot) { console.error(FACTORY_USAGE); return 2; }
    try {
      const r = scaffold(arg, { dir, family: flags.family, slot: flags.slot, presets: flags.presets, title: flags.title, summary: flags.summary, specDir: flags.spec && resolve(flags.spec) });
      out(r, `scaffolded ${r.dir}\n  root .${r.prefix} · window.${r.initName}(opts) → { destroy() } · presets ${r.presets.map((p) => `${p.id} (${p.theme})`).join(', ')}\n  next: build to the spec, then patterns verify ${arg}${flags.dir ? ` --dir ${flags.dir}` : ''}`);
      return 0;
    } catch (e) { console.error(`patterns new: ${e.message}`); return 2; }
  }
  if (sub === 'verify') {
    const p = arg && find(arg);
    if (!p) { console.error(`patterns verify: no pattern "${arg}" in ${dir} or the library`); return 2; }
    const probs = staticProblems(p);
    let gates = [];
    if (!flags.static && !probs.length) gates = runtimeGates(p, { out: resolve(flags.out || join(ROOT, 'artifacts', 'pattern-factory', 'gates', p.name)) });
    const failed = gates.filter((g) => !g.ok);
    if (!flags.static) { const gd = join(GATES_DIR, p.name); mkdirSync(gd, { recursive: true }); writeFileSync(join(gd, 'gates.json'), JSON.stringify({ t: new Date().toISOString(), name: p.name, static: probs, gates }, null, 2) + '\n'); }
    const lines = [`patterns verify ${p.name}`, ...probs.map((x) => `FAIL static  ${x}`), ...gates.map((g) => `${g.ok ? 'ok  ' : 'FAIL'} ${g.gate.padEnd(8)} ${g.preset.padEnd(12)} ${(g.ms / 1000).toFixed(0)}s${g.fails.length ? `  ${g.fails.join(' · ').slice(0, 300)}` : ''}`)];
    if (probs.length) lines.push('(runtime gates run once the static checklist passes)');
    else if (flags.static) lines.push('static checklist passed (runtime gates skipped: --static)');
    else lines.push(failed.length ? `${failed.length} runtime gate(s) failed; logs in the --out folder` : 'passed: static checklist and runtime gates for every preset');
    out({ name: p.name, static: probs, gates }, lines.join('\n'));
    return probs.length || failed.length ? 1 : 0;
  }
  if (sub === 'judge') {
    const p = arg && find(arg);
    if (!p) { console.error(`patterns judge: no pattern "${arg}"`); return 2; }
    if (flags.record) {
      try {
        const l = recordJudge(p, { file: resolve(flags.record), batch: flags.batch || '', minutes: flags.minutes ? Number(flags.minutes) : undefined });
        out(l, `${p.name}: judge ${l.score} → ${l.admit}: ${l.reason}${l.status === 'dropped' ? ' (stays out of the library)' : `; promote with patterns promote ${p.name}`}`);
        return 0;
      } catch (e) { console.error(`patterns judge: ${e.message}`); return 2; }
    }
    if (!flags.out) { console.error(FACTORY_USAGE); return 2; }
    const r = prepareJudge(p, { out: resolve(flags.out), sheets: !flags['no-sheets'] });
    out(r, `judge brief ${r.brief}\n${r.sheets.map((s) => `  ${s.preset}: ${s.status === 0 ? 'sheets ok' : `sheets failed ${s.err}`}`).join('\n')}\nSpawn a fresh judge agent (agents/judge.md) on the brief, then: patterns judge ${p.name} --record ${join(flags.out, 'judge-solo.json')}`);
    return r.sheets.some((s) => s.status !== 0) ? 1 : 0;
  }
  if (sub === 'promote') {
    if (!arg) { console.error(FACTORY_USAGE); return 2; }
    try {
      const r = promote(arg, { from: dir, batch: flags.batch || '' });
      out(r, `${arg} → ${r.dst}${r.problems.length ? `\n${r.problems.map((x) => `FAIL ${x}`).join('\n')}` : '\nvalid; run patterns index --write and patterns coverage --write'}`);
      return r.problems.length ? 1 : 0;
    } catch (e) { console.error(`patterns promote: ${e.message}`); return 2; }
  }
  if (sub === 'admit') {
    const p = arg && loadPatterns(dir).find((x) => x.name === arg);
    if (!p || !flags.record) { console.error(FACTORY_USAGE); return 2; }
    try {
      const l = recordJudge(p, { file: resolve(flags.record), batch: flags.batch || '', minutes: flags.minutes ? Number(flags.minutes) : undefined });
      let promoted = null;
      let demoted = null;
      if (l.status !== 'dropped') promoted = promote(arg, { from: dir, batch: flags.batch || '' });
      else if (resolve(dir) !== resolve(PATTERNS_DIR) && existsSync(join(PATTERNS_DIR, arg, 'pattern.json'))) {
        // a re-judge dropped a pattern that an earlier round admitted: move the library copy out
        demoted = join(ROOT, 'artifacts', 'pattern-factory', 'demoted', arg);
        mkdirSync(join(demoted, '..'), { recursive: true });
        if (existsSync(demoted)) rmSync(demoted, { recursive: true, force: true });
        renameSync(join(PATTERNS_DIR, arg), demoted);
      }
      const docs = l.status !== 'dropped' || demoted ? refreshLibraryDocs() : null;
      out({ ...l, promoted, docs }, `${arg}: judge ${l.score}${l.raw !== l.score ? ` (raw ${l.raw})` : ''} → ${l.admit.toUpperCase()}: ${l.reason}${promoted ? `\n  → ${promoted.dst}${promoted.problems.length ? `\n${promoted.problems.map((x) => `  FAIL ${x}`).join('\n')}` : ''}` : ''}${demoted ? `\n  removed from the library → ${demoted}` : ''}${docs ? `\n  docs: coverage ${docs.coverage}, principles ${docs.principles}` : ''}`);
      return promoted && promoted.problems.length ? 1 : 0;
    } catch (e) { console.error(`patterns admit: ${e.message}`); return 2; }
  }
  if (sub === 'spot') {
    if (!arg || !existsSync(arg)) { console.error(FACTORY_USAGE); return 2; }
    const b = JSON.parse(readFileSync(arg, 'utf8'));
    const rows = batchStatus(b, { staging: dir });
    const judged = rows.filter((r) => r.score != null).map((r) => r.name);
    const dropped = rows.filter((r) => r.stage === 'dropped').map((r) => r.name);
    b.spotCheck = pickSpotChecks(judged.length ? judged : rows.map((r) => r.name), { n: Number(flags.n || admitConfig().spotPerBatch), seed: b.id, dropped });
    writeFileSync(arg, JSON.stringify(b, null, 2) + '\n');
    out(b.spotCheck, `batch ${b.id} spot checks: ${b.spotCheck.join(', ')}`);
    return 0;
  }
  if (sub === 'calibrate') {
    if (!flags.ratings) { console.error(FACTORY_USAGE); return 2; }
    const { parseGalleryExport } = await import('../../../evals/lib/pattern-gallery.mjs');
    const b = flags['batch-file'] ? JSON.parse(readFileSync(flags['batch-file'], 'utf8')) : { id: flags.batch || '', spotCheck: null };
    const exp = parseGalleryExport(readFileSync(resolve(flags.ratings), 'utf8'));
    const ledger = existsSync(LEDGER) ? readFileSync(LEDGER, 'utf8').trim().split('\n').map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((l) => l && l.event === 'judged') : [];
    const judgeOf = (n) => { const l = ledger.filter((x) => x.name === n).pop(); return l ? l.score : null; };
    const ratings = Object.entries(exp).map(([name, e]) => ({ name, ...e })).filter((e) => e.score > 0 && e.confirmed !== false && (!b.spotCheck || b.spotCheck.includes(e.name))).map((e) => ({ name: e.name, score: e.score, judge: e.judge ?? judgeOf(e.name), note: e.comment || '' }));
    const c = calibrate(ratings, { batch: String(b.id) });
    const lines = [`calibration from ${ratings.length} rated spot check(s): judge − rater = ${c.offset} over ${c.n} (last ${admitConfig().window} batches)`,
      c.tightened ? `judge runs kind by more than ${admitConfig().kindTolerance}: kept now needs ${c.keptMin}, candidate ${c.candidateMin}` : `thresholds: kept ${c.keptMin}, candidate ${c.candidateMin}`,
      ...c.demote.filter((d) => d.from !== d.to).map((d) => `  ${d.name}: ${d.from} → ${d.to} (rater ${d.score})`)];
    if (flags.apply) {
      const cfg = admitConfig();
      writeFileSync(ADMIT_FILE, JSON.stringify({ keptMin: c.keptMin, candidateMin: c.candidateMin, kindTolerance: cfg.kindTolerance, spotPerBatch: cfg.spotPerBatch, window: cfg.window, offset: c.offset, history: c.history }, null, 2) + '\n');
      for (const d of c.demote) {
        const pj = join(PATTERNS_DIR, d.name, 'pattern.json');
        if (!existsSync(pj)) continue;
        const m = JSON.parse(readFileSync(pj, 'utf8'));
        if (d.to === 'dropped') { const dst = join(ROOT, 'artifacts', 'pattern-factory', 'demoted', d.name); mkdirSync(join(dst, '..'), { recursive: true }); renameSync(join(PATTERNS_DIR, d.name), dst); }
        else { m.rating = { score: d.score, scale: 7, by: 'rater', status: d.to }; writeFileSync(pj, JSON.stringify(m, null, 2) + '\n'); }
      }
      const cal = join(ROOT, 'evals', 'judge-calibration', `patterns-spot-batch${b.id || 'x'}.json`);
      writeFileSync(cal, JSON.stringify({ set: `pattern-spot-checks-batch-${b.id}`, scale: 7, kind: 'isolated pattern demos from the factory, spot-checked by the rater', use: 'the judge-vs-rater offset on factory patterns; scores here win over the judge', mean: ratings.length ? +(ratings.reduce((s, r) => s + r.score, 0) / ratings.length).toFixed(2) : null, patterns: ratings.map((r) => ({ id: r.name, score: r.score, judge: r.judge, note: r.note })) }, null, 2) + '\n');
      const docs = refreshLibraryDocs();
      lines.push(`applied: ${ADMIT_FILE}, ${cal}; docs refreshed (coverage ${docs.coverage})`);
    } else lines.push('(dry run; --apply writes admit.json, the ratings into pattern.json, the calibration file)');
    out(c, lines.join('\n'));
    return 0;
  }
  if (sub === 'scout') {
    const q = scoutQueue();
    if (flags.add) {
      const r = scoutAdd(q, { move: flags.add, slot: flags.slot, family: flags.family, source: { kind: flags.kind || 'gallery', url: flags.url || '' }, licence: flags.licence, why: flags.why });
      saveScout(q); console.log(r.added ? `queued ${r.id}` : `already queued: ${r.id}`); return 0;
    }
    if (flags['from-job']) {
      const r = offerFromJob(q, { judge: JSON.parse(readFileSync(resolve(flags['from-job']), 'utf8')), page: flags.page || '', move: flags.move, slot: flags.slot, family: flags.family });
      if (r.offered) saveScout(q);
      console.log(r.offered ? `offered to the library: ${r.id}` : `not offered: ${r.reason}`); return 0;
    }
    const ranked = scoutRank(q, coverage());
    out(ranked, [`scout queue: ${ranked.length} queued (${q.items.length} total)`, ...ranked.slice(0, Number(flags.n || 30)).map((x) => `  ${String(x.priority).padStart(5)}  ${x.id.padEnd(34)} ${(x.slot || '-').padEnd(22)} ${x.source?.kind || ''}  ${x.rankWhy}`)].join('\n'));
    return 0;
  }
  if (sub === 'principles') {
    const r = principlesMarkdown(loadPatterns(PATTERNS_DIR));
    if (flags.write) { writeFileSync(PRINCIPLES_FILE, r.md); console.log(`wrote ${PRINCIPLES_FILE}: ${r.count} principles${r.missing.length ? `; missing: ${r.missing.join(', ')}` : ''}`); return 0; }
    console.log(r.md); return 0;
  }
  if (sub === 'novelty') {
    const p = arg && find(arg);
    if (!p) { console.error(`patterns novelty: no pattern "${arg}"`); return 2; }
    const n = novelty(p);
    out(n, [`${p.name}: ${n.variantOf ? `TOO CLOSE to ${n.variantOf} → would merge as a variant` : 'novel enough'}`, ...n.rows.map((r) => `  ${r.name.padEnd(24)} structure ${r.structure}  motion ${r.motion}  look ${r.look}${r.close ? '  CLOSE' : ''}`)].join('\n'));
    return 0;
  }
  if (sub === 'batch') {
    if (!arg || !existsSync(arg)) { console.error(FACTORY_USAGE); return 2; }
    const b = JSON.parse(readFileSync(arg, 'utf8'));
    const rows = batchStatus(b, { staging: dir });
    const rates = batchRates(b.id, { start: flags.start || b.start });
    const counts = {}; for (const r of rows) counts[r.stage] = (counts[r.stage] || 0) + 1;
    out({ rows, rates, counts }, [`batch ${b.id}: ${rows.length} patterns · ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ')}`,
      ...rows.map((r) => `  ${r.name.padEnd(22)} ${r.family.padEnd(10)} ${r.stage.padEnd(10)} ${r.score ?? '-'}  ${r.note.slice(0, 90)}`),
      `admission: kept ${rates.admission.kept} · candidate ${rates.admission.candidate} · variant ${rates.admission.variant} · dropped ${rates.admission.dropped}${rates.dropReasons.length ? `\n  dropped: ${rates.dropReasons.map((d) => `${d.name} (${d.reason})`).join('; ')}` : ''}`,
      `rates: ${rates.kept}/${rates.judged} admitted (≥ 4) · ${rates.perHour}/h · ${rates.minutesPerPattern ?? '-'} min per kept pattern · judge distribution ${JSON.stringify(rates.dist)} · mean ${rates.mean ?? '-'}`].join('\n'));
    return 0;
  }
  if (sub === 'coverage') {
    const cov = coverage({ staged: flags.staged ? loadPatterns(dir) : [] });
    if (flags.write) { writeFileSync(join(PATTERNS_DIR, 'TAXONOMY.md'), coverageMarkdown(cov) + '\n'); console.log(`wrote ${join(PATTERNS_DIR, 'TAXONOMY.md')}: ${cov.filled}/${cov.total} slots filled (${cov.pct}%)`); return 0; }
    out(cov, [`coverage: ${cov.filled}/${cov.total} slots filled (${cov.pct}%)`, ...cov.families.map((f) => `  ${f.title.padEnd(40)} ${String(f.filled).padStart(2)}/${f.total}  gaps: ${f.slots.filter((s) => s.state !== 'filled').map((s) => s.id).join(', ')}`)].join('\n'));
    return 0;
  }
  if (sub === 'gallery') {
    const { galleryData, galleryHtml } = await import('../../../evals/lib/pattern-gallery.mjs');
    let only = flags.only ? flags.only.split(',').map((s) => s.trim()) : null, spot = [], id = flags.id;
    if (flags['batch-file']) { const b = JSON.parse(readFileSync(flags['batch-file'], 'utf8')); only = b.patterns.map((p) => p.name); spot = b.spotCheck || []; id = id || `batch ${b.id}`; }
    if (!flags.out) { console.error(FACTORY_USAGE); return 2; }
    // Library first (admitted patterns, variants' parents), then staging (dropped ones stay there).
    const dirs = flags.dir ? [resolve(flags.dir)] : [PATTERNS_DIR, STAGING];
    const data = galleryData({ dir: dirs[0], dirs: dirs.slice(1), id, only, spot });
    const html = galleryHtml(data);
    writeFileSync(resolve(flags.out), html);
    console.log(`${resolve(flags.out)}  ${(html.length / 1024 / 1024).toFixed(1)} MB, ${data.patterns.length} patterns (${data.patterns.filter((p) => p.judge).length} with a judge pre-fill)`);
    return 0;
  }
  console.error(FACTORY_USAGE);
  return 2;
}

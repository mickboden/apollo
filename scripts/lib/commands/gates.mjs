import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from '../args.mjs';
import { readProgress, addProgress } from '../progress.mjs';

const USAGE = `Usage: gates <file> --lane new|refine|fix|explore [--type <type>] [--steps .design/flow.json] [--app] [--project dir]
             [--only a,b] [--skip a,b] [--jobs 3] [--record] [--out dir] [--json]
Runs the lane's CLI gates at once instead of one after another (round 9: about 8 minutes a page went to gates
run in a row and re-run by hand). Chrome gates run --jobs at a time; the timing-sensitive ones (mount --motion,
motion --opening) run after them, alone, so the parallel ones do not skew their frame timing.
--record writes each result into the run's progress (\`progress add --gate\`). Logs: <out>/<gate>.txt.
Exit: 0 every gate passed · 1 a gate failed · 2 a gate could not run.`;

// [gate, args(file, o), needs]. needs: 'type' (an artifact type), 'steps' (a flow file), 'direction'.
const GATES = {
  lint: [(f, o) => ['lint', f, ...(o.project ? ['--project', o.project] : [])]],
  render: [(f, o) => ['render', f, '--out', join(o.out, 'render')]],
  'first-screen': [(f, o) => ['first-screen', f, ...(o.type ? ['--type', o.type] : []), ...(o.app ? ['--app'] : []), '--out', join(o.out, 'first-screen')]],
  density: [(f, o) => ['density', f, '--type', o.type], 'type'],
  finish: [(f, o) => ['finish', f, '--out', join(o.out, 'finish')]],
  flow: [(f, o) => ['flow', f, '--steps', o.steps, ...(o.app ? ['--app'] : []), '--out', join(o.out, 'flow')], 'steps'],
  scroll: [(f, o) => ['scroll', f, '--out', join(o.out, 'scroll')]],
  imagery: [(f, o) => ['imagery', f, '--out', join(o.out, 'imagery')]],
  style: [(f, o) => ['style', f, ...(o.project ? ['--project', o.project] : [])], 'direction'],
  palette: [(f, o) => ['palette', f, ...(o.type ? ['--type', o.type] : []), ...(o.project ? ['--project', o.project] : [])]],
  patterns: [(f, o) => ['patterns', 'gate', f, ...(o.type ? ['--type', o.type] : [])]],
  mount: [(f, o) => ['mount', f, '--motion', ...(o.type ? ['--type', o.type] : []), ...(o.app ? ['--app'] : []), '--out', join(o.out, 'mount')], null, 'serial'],
  opening: [(f) => ['motion', f, '--opening'], null, 'serial'],
};
export const LANE_GATES = {
  new: ['flow', 'mount', 'scroll', 'imagery', 'patterns', 'render', 'lint', 'first-screen', 'density', 'finish', 'style', 'palette'],
  refine: ['flow', 'mount', 'scroll', 'imagery', 'patterns', 'render', 'lint', 'first-screen', 'density', 'finish', 'style', 'palette'],
  explore: ['lint', 'render', 'first-screen'],
  fix: ['mount', 'render', 'lint'],
  replicate: ['render', 'lint'],
  tweak: ['render', 'lint'],
};
const CLI = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'cli.mjs');

// A static look for WebGL (three.js, a webgl context) in a local file and the scripts it loads from disk.
export function usesWebGL(file) {
  if (/^https?:/.test(file) || !existsSync(file)) return false;
  const RE = /getContext\(\s*['"`](webgl2?|experimental-webgl)|\bTHREE\.|from\s+['"][^'"]*three(\.module)?(\.min)?\.js|WebGLRenderer|regl\(|ogl['"]/;
  try {
    const html = readFileSync(file, 'utf8'); if (RE.test(html)) return true;
    for (const m of html.matchAll(/<script[^>]+src=["']([^"':]+)["']/g)) { const p = join(dirname(file), m[1]); if (existsSync(p) && RE.test(readFileSync(p, 'utf8'))) return true; }
  } catch { return false; }
  return false;
}

export function planGates(lane, o) {
  const names = o.only?.length ? o.only : (LANE_GATES[String(lane || '').toLowerCase()] || []);
  const plan = [];
  for (const n of names) {
    if (o.skip?.includes(n)) continue;
    const g = GATES[n]; if (!g) { plan.push({ name: n, skip: `unknown gate (one of ${Object.keys(GATES).join(', ')})` }); continue; }
    const [args, need, mode] = g;
    if (need === 'type' && !o.type) { plan.push({ name: n, skip: 'needs --type' }); continue; }
    if (need === 'steps' && !(o.steps && existsSync(o.steps))) { if (o.only?.includes(n)) plan.push({ name: n, skip: 'needs --steps <flow.json>' }); continue; }
    if (need === 'direction' && !o.project) { plan.push({ name: n, skip: 'needs --project (the Direction)' }); continue; }
    // A 3D page's scroll scrub runs alone after the parallel gates: two Chromes rendering WebGL at once in
    // software made it slow and flaky (round 10).
    plan.push({ name: n, argv: args(o.file, o), serial: mode === 'serial' || (n === 'scroll' && !!o.gl) });
  }
  return plan;
}

function runOne(g, o, runner) {
  return new Promise((res) => {
    const t0 = Date.now(); let out = '';
    const p = runner(process.execPath, [CLI, ...g.argv], { env: process.env });
    p.stdout?.on('data', (d) => { out += d; }); p.stderr?.on('data', (d) => { out += d; });
    p.on('error', (e) => res({ ...g, code: 2, out: String(e.message || e), sec: 0 }));
    p.on('close', (code) => res({ ...g, code: code ?? 2, out, sec: Math.round((Date.now() - t0) / 1000) }));
  });
}

// The progress line for one gate: passed, "failed: <first finding>" or "not run: <reason>".
export function resultLine(r) {
  if (r.skip) return `not run: ${r.skip}`;
  if (r.code === 0) return 'passed';
  const first = (r.out.split('\n').find((l) => /^\s*(FAIL|✗|error)/i.test(l)) || r.out.split('\n').find((l) => l.trim()) || '').trim().slice(0, 160);
  return `${r.code === 1 ? 'failed' : 'not run'}: ${first || `exit ${r.code}`}`;
}

export async function runGates(o, { runner = spawn } = {}) {
  const plan = planGates(o.lane, o);
  const todo = plan.filter((g) => !g.skip); const parallel = todo.filter((g) => !g.serial); const serial = todo.filter((g) => g.serial);
  const results = plan.filter((g) => g.skip).map((g) => ({ ...g, code: 2, out: '', sec: 0 }));
  const jobs = Math.max(1, Number(o.jobs) || 3); let i = 0;
  await Promise.all(Array.from({ length: Math.min(jobs, parallel.length) }, async () => { while (i < parallel.length) results.push(await runOne(parallel[i++], o, runner)); }));
  for (const g of serial) results.push(await runOne(g, o, runner));
  return plan.map((g) => results.find((r) => r.name === g.name));
}

export async function run(argv) {
  let flags, positionals;
  try { ({ flags, positionals } = parseArgs(argv, { string: ['lane', 'type', 'steps', 'project', 'only', 'skip', 'jobs', 'out'], boolean: ['app', 'record', 'json'] })); }
  catch (e) { console.error(`${e.message}\n\n${USAGE}`); return 2; }
  const file = positionals[0];
  if (!file || !flags.lane || !LANE_GATES[flags.lane.toLowerCase()]) { console.error(USAGE); return 2; }
  if (!/^https?:/.test(file) && !existsSync(file)) { console.error(`gates: ${file} not found`); return 2; }
  // Round 10: without --type the density gate was skipped and easy to miss in the list. A lane that runs density
  // now stops before running anything; --skip density (or --only) runs without it on purpose.
  const wanted = String(flags.only || '').trim() ? String(flags.only).split(',').map((x) => x.trim()) : LANE_GATES[flags.lane.toLowerCase()];
  if (!flags.type && wanted.includes('density') && !String(flags.skip || '').split(',').map((x) => x.trim()).includes('density')) { console.error('gates: the density gate needs --type <artifact type> (landing, editorial, poster, app, dashboard…); pass it, or --skip density to run without it'); return 2; }
  const project = flags.project || (existsSync('.design') ? process.cwd() : null);
  const out = flags.out || join(project || '.', '.design', 'gates');
  mkdirSync(out, { recursive: true });
  const list = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
  const steps = flags.steps || (project && existsSync(join(project, '.design', 'flow.json')) ? join(project, '.design', 'flow.json') : null);
  const t0 = Date.now();
  const results = await runGates({ file, gl: usesWebGL(file), lane: flags.lane, type: flags.type, steps, app: flags.app, project, only: list(flags.only), skip: list(flags.skip), jobs: flags.jobs, out });
  for (const r of results) if (r.out) writeFileSync(join(out, `${r.name}.txt`), r.out);
  const lines = results.map((r) => ({ gate: r.name, result: resultLine(r), sec: r.sec, code: r.code }));
  if (flags.record && project && readProgress(project)) addProgress(project, { phase: 'gates', gates: lines.map((l) => `${l.gate}=${l.result}`), note: `cli.mjs gates (${Math.round((Date.now() - t0) / 1000)} s)` });
  if (flags.json) console.log(JSON.stringify({ seconds: Math.round((Date.now() - t0) / 1000), gates: lines }, null, 2));
  else { for (const l of lines) console.log(`${l.code === 0 ? 'PASS' : l.code === 1 ? 'FAIL' : 'SKIP'} ${l.gate.padEnd(12)} ${String(l.sec).padStart(4)} s  ${l.code === 0 ? '' : l.result}`); console.log(`gates: ${lines.length} in ${Math.round((Date.now() - t0) / 1000)} s; logs in ${out}`); }
  return lines.some((l) => l.code === 1) ? 1 : lines.some((l) => l.code === 2) ? 2 : 0;
}

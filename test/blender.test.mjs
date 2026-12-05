import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import {
  candidates, parseVersion, versionOk, detect, runnerArgs, inspectGlb, checkBudgets, recordAssets, stillEntry, sequenceEntry, modelEntry, manifestProblems, ltsTarball,
  installHint, PRESETS, BUDGETS, RUNNER, runBlender,
} from '../scripts/lib/blender.mjs';
import { computeMetrics, gradeMetrics, LIMITS } from '../scripts/lib/render3d.mjs';
import { COMMANDS } from '../scripts/cli.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const cli = (args) => spawnSync(process.execPath, [join(root, 'scripts/cli.mjs'), ...args], { encoding: 'utf8' });

test('blender is a CLI command and the runner, examples and docs exist', () => {
  assert.ok(Object.hasOwn(COMMANDS, 'blender'));
  assert.ok(existsSync(RUNNER));
  for (const f of ['scripts/blender/examples/folding_kayak.py', 'scripts/blender/examples/ceramic_lamp.py', 'scripts/blender/apollo_bpy/export.py',
    'agents/blender.md', 'agents/critic-3d.md', 'skills/director/references/blender.md']) assert.ok(existsSync(join(root, f)), f);
  assert.deepEqual(Object.keys(PRESETS).sort(), ['abstract-hero', 'outdoor-hdri', 'product-studio', 'tabletop-editorial']);
  const py = readFileSync(join(root, 'scripts/blender/apollo_bpy/lighting.py'), 'utf8');
  for (const k of Object.keys(PRESETS)) assert.match(py, new RegExp(`'${k}'`), `lighting.py registers ${k}`);
});

test('detection order: env vars first, then PATH, apollo tools, platform locations', () => {
  const have = new Set(['/usr/bin/blender', '/hh/u/.apollo/tools/blender-5.2.5-linux-x64/blender', '/opt/blender/blender']);
  const c = candidates({
    env: { APOLLO_BLENDER: '/x/blender', PATH: '/usr/bin:/bin' }, home: '/hh/u', platform: 'linux', cwd: '/proj',
    exists: (p) => have.has(p), list: (d) => (d === '/hh/u/.apollo/tools' ? ['blender-5.2.5-linux-x64', 'other'] : []),
  });
  assert.deepEqual(c.map((x) => x.how), ['$APOLLO_BLENDER', 'PATH', 'apollo tools', '/opt']);
  const mac = candidates({ env: { PATH: '' }, home: '/uu/u', platform: 'darwin', cwd: '/p', exists: (p) => p.startsWith('/Applications/Blender.app'), list: () => [] });
  assert.equal(mac[0].path, '/Applications/Blender.app/Contents/MacOS/Blender');
});

test('version parsing and the minimum version', () => {
  const v = parseVersion('Blender 5.2.5 LTS (hash 5f2fd03c4701 built 2026-11-24)');
  assert.deepEqual([v.major, v.minor, v.patch, v.lts], [5, 2, 5, true]);
  assert.equal(parseVersion('Blender 4.1.0').lts, false);
  assert.ok(versionOk(parseVersion('Blender 4.2.0')));
  assert.ok(!versionOk(parseVersion('Blender 3.6.9 LTS')));
  assert.equal(parseVersion('nothing'), null);
});

test('detect: first working candidate wins; a missing library gives the apt line; none gives the install hint', () => {
  const opts = { env: { APOLLO_BLENDER: '/a/blender', BLENDER: '/b/blender', PATH: '' }, platform: 'linux', home: '/h', cwd: '/c', exists: () => false, list: () => [] };
  const ok = detect({ ...opts, run: (p) => (p === '/b/blender' ? { stdout: 'Blender 5.2.5 LTS' } : { stdout: 'Blender 3.6.0' }) });
  assert.ok(ok.ok); assert.equal(ok.path, '/b/blender'); assert.match(ok.tried[0].error, /too old/);
  const libs = detect({ ...opts, run: () => ({ stdout: '', stderr: 'error while loading shared libraries: libSM.so.6' }) });
  assert.ok(!libs.ok); assert.match(libs.fix, /apt-get install/);
  const none = detect({ env: { PATH: '' }, platform: 'linux', home: '/h', cwd: '/c', exists: () => false, list: () => [], run: () => ({}) });
  assert.equal(none.problem, 'Blender is not installed');
  assert.match(installHint({ platform: 'darwin' }), /brew install --cask blender/);
  assert.match(ltsTarball('5.2.5'), /Blender5\.2\/blender-5\.2\.5-linux-x64\.tar\.xz$/);
});

test('runner arguments', () => {
  const a = runnerArgs({ scene: 'k.py', mode: 'sequence', out: '/tmp/o', frames: 48, sizes: 'desktop=1200x750', samples: 24, options: { color: 'red' } });
  assert.deepEqual(a.slice(0, 6), ['-b', '--factory-startup', '--python-exit-code', '1', '-P', RUNNER]);
  for (const x of ['--mode', 'sequence', '--frames', '48', '--sizes', 'desktop=1200x750', '--samples', '24', '--option', 'color=red']) assert.ok(a.includes(x), x);
  assert.ok(!a.includes('--time-limit'));
  assert.throws(() => runnerArgs({}), /scene/);
  // --shot: close-up framing override, objects are serialised
  const b = runnerArgs({ scene: 'k.py', mode: 'draft', out: '/tmp/o', shot: { focal: 40, target: [1, 0, 0.3] } });
  assert.equal(b[b.indexOf('--shot') + 1], '{"focal":40,"target":[1,0,0.3]}');
  assert.ok(!runnerArgs({ scene: 'k.py' }).includes('--shot'));
});

function rgba(w, h, f) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [r, g, b] = f(x, y); const i = (y * w + x) * 4; d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255; }
  return d;
}

test('3D gate metrics: clean gradient passes; grain, fireflies, clipping and crushed blacks fail', () => {
  const w = 200, h = 120;
  const clean = computeMetrics(rgba(w, h, (x) => { const v = 80 + x * 0.3; return [v, v, v]; }), w, h);
  assert.equal(gradeMetrics(clean).length, 0, JSON.stringify(clean));
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const noisy = computeMetrics(rgba(w, h, () => { const v = 120 + (rnd() - 0.5) * 6; return [v, v, v]; }), w, h);
  assert.ok(noisy.noise > LIMITS.noise, `noise ${noisy.noise}`);
  assert.ok(gradeMetrics(noisy).some((f) => f.rule === 'render-noise'));
  const ff = computeMetrics(rgba(w, h, (x, y) => ((x * 7 + y * 13) % 97 === 0 && x > 1 && y > 1 ? [250, 250, 250] : [90, 90, 90])), w, h);
  assert.ok(gradeMetrics(ff).some((f) => f.rule === 'render-fireflies'), `fireflies ${ff.fireflies}`);
  const blown = computeMetrics(rgba(w, h, (x) => (x < 40 ? [255, 255, 255] : [120, 120, 120])), w, h);
  assert.ok(gradeMetrics(blown).some((f) => f.rule === 'blown-highlights'));
  const dark = computeMetrics(rgba(w, h, (x) => (x < 60 ? [0, 0, 0] : [100, 100, 100])), w, h);
  assert.ok(gradeMetrics(dark).some((f) => f.rule === 'crushed-blacks'));
});

function glb(json) {
  const j = Buffer.from(JSON.stringify(json)); const pad = (4 - (j.length % 4)) % 4;
  const jp = Buffer.concat([j, Buffer.alloc(pad, 0x20)]);
  const head = Buffer.alloc(20); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(20 + jp.length, 8);
  head.writeUInt32LE(jp.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
  return Buffer.concat([head, jp]);
}

test('GLB inspection and web budgets', () => {
  const dir = mkdtempSync(join(tmpdir(), 'apollo-blender-'));
  const good = join(dir, 'good.glb');
  writeFileSync(good, glb({ asset: { version: '2.0' }, extensionsUsed: ['KHR_draco_mesh_compression', 'EXT_texture_webp'], meshes: [{ primitives: [{ indices: 0 }] }], accessors: [{ count: 3000 }], images: [{ mimeType: 'image/webp' }], materials: [{}] }));
  const g = inspectGlb(readFileSync(good));
  assert.equal(g.triangles, 1000); assert.deepEqual(g.images, ['image/webp']);
  assert.ok(checkBudgets({ glb: good }).ok);
  const bad = join(dir, 'bad.glb');
  writeFileSync(bad, glb({ asset: { version: '2.0' }, meshes: [{ primitives: [{ indices: 0 }] }], accessors: [{ count: 3 * 400000 }], images: [{ mimeType: 'image/png' }] }));
  const rules = checkBudgets({ glb: bad }).findings.map((f) => f.rule).sort();
  assert.deepEqual(rules, ['glb-png-textures', 'glb-triangles', 'glb-uncompressed']);
  const seq = join(dir, 'seq'); mkdirSync(seq);
  for (let i = 1; i <= 12; i++) writeFileSync(join(seq, `${String(i).padStart(4, '0')}.webp`), Buffer.alloc(300 * 1024));
  const sr = checkBudgets({ sequenceDir: seq }).findings.map((f) => f.rule).sort();
  assert.deepEqual(sr, ['frame-heavy', 'sequence-choppy']);
  assert.ok(BUDGETS.sequenceDesktopKb > BUDGETS.sequencePhoneKb);
});

test('Blender outputs are recorded in .design/assets.json as manifest v2 entries (source blender)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'apollo-assets-'));
  mkdirSync(join(dir, '.design'));
  writeFileSync(join(dir, '.design', 'assets.json'), JSON.stringify({ version: 2, assets: [{ id: 'wc:1', kind: 'photo', source: 'archive', role: 'texture' }] }));
  const out = join(dir, 'assets', '3d', 'vase', 'render');
  const still = stillEntry(dir, { id: 'vase-render-desktop', role: 'hero', scene: 'scripts/blender/examples/stoneware_vase.py', alt: 'Ash-glazed stoneware vase on an oak table',
    png: join(out, 'desktop.png'), width: 2400, height: 1500, seconds: 300, samples: 256,
    files: [{ path: join(out, 'web', 'desktop-1440.webp'), width: 1440, format: 'webp' }, { path: join(out, 'web', 'desktop-1440.avif'), width: 1440, format: 'avif' }, { path: join(out, 'web', 'desktop-2400.webp'), width: 2400, format: 'webp' }] });
  assert.equal(still.id, 'blender:vase-render-desktop'); assert.equal(still.kind, 'photo'); assert.equal(still.source, 'blender');
  assert.equal(still.raw, 'assets/3d/vase/render/desktop.png');
  assert.deepEqual(still.files, [{ width: 1440, height: 900, webp: 'assets/3d/vase/render/web/desktop-1440.webp', avif: 'assets/3d/vase/render/web/desktop-1440.avif' }, { width: 2400, height: 1500, webp: 'assets/3d/vase/render/web/desktop-2400.webp' }]);
  const seq = sequenceEntry(dir, { id: 'vase-seq-desktop', role: 'scroll-scrub', dir: join(dir, 'assets', '3d', 'vase', 'seq', 'desktop'), count: 48, width: 1200, height: 750 });
  assert.deepEqual(seq.frames, { pattern: 'assets/3d/vase/seq/desktop/%04d.webp', count: 48, fps: 30 });
  const glb = modelEntry(dir, { id: 'vase-model', role: 'interactive', glb: join(dir, 'assets', '3d', 'vase', 'model.glb'), kb: 480, triangles: 90000 });
  assert.equal(glb.kind, 'model'); assert.equal(glb.glb, 'assets/3d/vase/model.glb');
  for (const e of [still, seq, glb]) assert.deepEqual(manifestProblems(e), []);
  assert.deepEqual(manifestProblems({ ...still, alt: '' }), ['alt missing']);
  recordAssets(dir, [still, seq]);
  recordAssets(dir, [{ ...still, render: { ...still.render, seconds: 280 } }, glb]);
  const m = JSON.parse(readFileSync(join(dir, '.design', 'assets.json'), 'utf8'));
  assert.equal(m.version, 2);
  assert.deepEqual(m.assets.map((a) => a.id), ['wc:1', 'blender:vase-seq-desktop', 'blender:vase-render-desktop', 'blender:vase-model']);
  assert.equal(m.assets[2].render.seconds, 280);
  assert.throws(() => recordAssets(dir, [{ id: 'x', kind: 'render', source: 'blender' }]), /kind/);
});

test('cli: presets and mcp run without Blender; render without a scene is a usage error', () => {
  const p = cli(['blender', 'presets']);
  assert.equal(p.status, 0); assert.match(p.stdout, /product-studio/); assert.match(p.stdout, /folding_kayak\.py/);
  const m = cli(['blender', 'mcp']); assert.equal(m.status, 0); assert.match(m.stdout, /9876/);
  assert.equal(cli(['blender', 'render']).status, 2);
  assert.equal(cli(['blender', 'nope']).status, 2);
});

const found = detect();
test('runner smoke test: a tiny draft and a two-frame sequence render (skips without Blender)', { skip: !found.ok && 'Blender not installed', timeout: 240000 }, async () => {
  const out = mkdtempSync(join(tmpdir(), 'apollo-bl-run-'));
  const scene = join(here, 'fixtures/blender/cube.py');
  const r = await runBlender(found.path, runnerArgs({ scene, mode: 'draft', out, sizes: 'desktop=64x40', samples: 4 }), { onLine: () => {} });
  assert.equal(r.code, 0, r.tail);
  assert.ok(existsSync(join(out, 'desktop.png')));
  assert.equal(r.report.outputs[0].width, 64);
  const s = await runBlender(found.path, runnerArgs({ scene, mode: 'sequence', out, sizes: 'phone=40x64', samples: 2, frames: 2 }), { onLine: () => {} });
  assert.equal(s.code, 0, s.tail);
  assert.ok(existsSync(join(out, 'frames-phone', '0002.png')));
});

import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, statSync, createWriteStream } from 'node:fs';
import { join, resolve, basename, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseArgs } from '../args.mjs';
import {
  detect, probeMcp, runnerArgs, runBlender, encodeStill, encodeSequence, checkBudgets, gltfpack, recordAssets, stillEntry, sequenceEntry, modelEntry,
  hasFfmpeg, installHint, ltsTarball, PRESETS, EXAMPLES, BUDGETS, MCP_PORT,
} from '../blender.mjs';
import { imageMetrics, gradeMetrics } from '../render3d.mjs';

const USAGE = `Usage:
  blender doctor [--json]                      find Blender, ffmpeg, gltfpack and a running Blender MCP add-on
  blender presets                              lighting presets and example scenes
  blender render <scene.py> [--out dir] [--sizes desktop=2400x1500,phone=780x1560] [--samples 128] [--time-limit 300] [--preset p] [--id hero] [--role hero] [--alt text] [--title t] [--project dir]
  blender sequence <scene.py> [--out dir] [--frames 48] [--sizes desktop=1200x750,phone=640x960] [--samples 24] [--id scrub] [--project dir]
  blender draft <scene.py> [--sizes desktop=960x600] [--samples 32] [--shot '{"location":[1,-1.3,0.9],"target":[1.5,0,0.3],"focal":40}']   quick look (no encode); --shot overrides the framing for close-up checks of details
  blender export <scene.py> [--out dir] [--texture-size 1024] [--budget-kb 2500] [--id model] [--project dir]
  blender check [--still a.png,b.png] [--glb model.glb] [--sequence dir] [--phone] [--json]   the 3D gate's numbers (noise, fireflies, clipped highlights, crushed blacks) and web budgets
  blender install [--version 5.2.5]            Linux x64: download the LTS into .apollo/tools; elsewhere print how
  blender mcp                                  how to drive a live Blender through the blender-mcp add-on
Scenes are Python files using scripts/blender/apollo_bpy (see scripts/blender/examples/). Renders resume: rerun the same command after an interruption.`;

const str = ['out', 'sizes', 'samples', 'time-limit', 'preset', 'id', 'project', 'frames', 'frame-range', 'texture-size', 'budget-kb', 'still', 'glb', 'sequence', 'version', 'engine', 'role', 'shot', 'title', 'alt'];

async function needBlender(json) {
  const d = detect();
  if (!d.ok) { console.error(`${d.problem}. ${d.fix}\nWithout Blender, use a photo (assets search) or the three.js studio stage; see skills/director/references/blender.md.`); }
  return d;
}

function options(flags) {
  const o = {};
  for (const kv of [].concat(flags.option || [])) { const [k, ...v] = String(kv).split('='); if (k) o[k] = v.join('='); }
  return o;
}

export async function run(argv) {
  const [sub, ...rest] = argv;
  let flags, positionals;
  try { ({ flags, positionals } = parseArgs(rest, { string: str, boolean: ['json', 'phone', 'no-encode', 'no-pack'], multi: ['option'] })); }
  catch (e) { console.error(`${e.message}\n${USAGE}`); return 2; }
  const root = resolve(flags.project || '.');

  if (!sub || sub === 'help' || sub === '--help') { console.log(USAGE); return sub ? 0 : 2; }

  if (sub === 'doctor' || sub === 'detect') {
    const d = detect();
    const mcp = await probeMcp();
    const ff = hasFfmpeg();
    const gp = !spawnSync('gltfpack', ['-h'], { encoding: 'utf8' }).error;
    const res = { blender: d.ok ? { path: d.path, version: d.version.string, found: d.how } : { problem: d.problem, fix: d.fix, tried: d.tried }, ffmpeg: ff, gltfpack: gp, mcp };
    if (flags.json) { console.log(JSON.stringify(res, null, 2)); return d.ok ? 0 : 1; }
    console.log(d.ok ? `✓ Blender ${d.version.string} (${d.how}): ${d.path}` : `✗ ${d.problem}\n  fix: ${d.fix}`);
    console.log(ff ? `✓ ffmpeg (webp ${ff.webp ? 'yes' : 'no'}, avif ${ff.avif ? 'yes' : 'no'}, h264 ${ff.h264 ? 'yes' : 'no'})` : '✗ ffmpeg not found: stills stay PNG, sequences stay PNG frames (install ffmpeg for webp/avif/mp4)');
    console.log(gp ? '✓ gltfpack (meshopt + KTX2 repack)' : '· gltfpack not found (optional: npm i -g gltfpack); GLBs ship with Draco + WebP');
    console.log(mcp.ok ? `✓ Blender MCP add-on listening on ${mcp.host}:${mcp.port}${mcp.scene ? ` (scene ${mcp.scene})` : ''}` : `· Blender MCP add-on not running on port ${mcp.port} (optional; see: blender mcp)`);
    return d.ok ? 0 : 1;
  }

  if (sub === 'presets') {
    for (const [k, v] of Object.entries(PRESETS)) console.log(`${k.padEnd(20)} ${v}`);
    console.log('\nExample scenes:');
    for (const f of readdirSync(EXAMPLES).filter((x) => x.endsWith('.py'))) console.log(`  ${join('scripts/blender/examples', f)}`);
    return 0;
  }

  if (sub === 'mcp') {
    const mcp = await probeMcp();
    console.log(`Blender MCP (the blender-mcp add-on) lets an agent drive a live Blender: inspect the scene, run bpy, take viewport screenshots.
  1. In Blender: Edit > Preferences > Add-ons > Install the add-on file (addon.py from github.com/ahujasid/blender-mcp), enable "Interface: Blender MCP".
  2. In the 3D view sidebar (N) > BlenderMCP tab > "Connect to MCP server" (listens on localhost:${MCP_PORT}).
  3. Add the MCP server to the agent: command "uvx", args ["blender-mcp"].
Apollo's pipeline does not need it: renders run headless from scene files (blender render/sequence/export). Use MCP to look at
or hand-tune a scene interactively, then save the change back into the scene file so renders stay reproducible.
Status: ${mcp.ok ? `listening on ${mcp.host}:${mcp.port}` : `not running (${mcp.reason})`}`);
    return 0;
  }

  if (sub === 'install') {
    const version = flags.version || '5.2.5';
    if (process.platform !== 'linux' || process.arch !== 'x64') { console.log(installHint()); return 0; }
    const dir = join(root, '.apollo', 'tools'); mkdirSync(dir, { recursive: true });
    const target = join(dir, `blender-${version}-linux-x64`, 'blender');
    if (existsSync(target)) { console.log(`Already installed: ${target}`); return 0; }
    const url = ltsTarball(version); const tar = join(dir, basename(url));
    console.log(`Downloading ${url} (about 400 MB) …`);
    if (!existsSync(tar)) {
      const r = await fetch(url); if (!r.ok) { console.error(`download failed: HTTP ${r.status}`); return 2; }
      const ws = createWriteStream(tar);
      for await (const chunk of r.body) ws.write(chunk);
      await new Promise((ok) => ws.end(ok));
    }
    let x = spawnSync('tar', ['-xJf', tar, '-C', dir], { stdio: 'inherit' });
    if (x.status !== 0) x = spawnSync('python3', ['-c', `import tarfile,sys; tarfile.open(sys.argv[1]).extractall(sys.argv[2])`, tar, dir], { stdio: 'inherit' });
    if (x.status !== 0) { console.error('could not extract (install xz-utils)'); return 2; }
    const d = detect();
    console.log(d.ok ? `✓ Blender ${d.version.string}: ${d.path}` : `✗ installed but did not run: ${d.fix}`);
    return d.ok ? 0 : 1;
  }

  if (sub === 'check') {
    const stills = flags.still ? String(flags.still).split(',') : [];
    const findings = []; const facts = {};
    const b = checkBudgets({ glb: flags.glb, sequenceDir: flags.sequence, phone: flags.phone, stills: stills.filter((s) => !/\.png$/i.test(s)) });
    findings.push(...b.findings); Object.assign(facts, b.facts);
    if (stills.length) {
      const m = await imageMetrics(stills);
      facts.images = m;
      for (const r of m) findings.push(...gradeMetrics(r).map((f) => ({ ...f, detail: `${basename(r.file)}: ${f.detail}` })));
    }
    if (flags.json) console.log(JSON.stringify({ ok: !findings.length, findings, facts }, null, 2));
    else {
      for (const r of facts.images || []) console.log(`${basename(r.file)}  noise ${r.noise.toFixed(2)}  fireflies ${r.fireflies}/MP  clipped ${(r.clipped * 100).toFixed(2)}%  crushed ${(r.crushed * 100).toFixed(1)}%  mean ${r.mean.toFixed(0)}`);
      if (facts.glb) console.log(`GLB ${facts.glb.kb} KB, ${facts.glb.triangles} triangles, ${facts.glb.extensions.join(', ') || 'no extensions'}`);
      if (facts.sequence) console.log(`sequence ${facts.sequence.frames} frames, ${facts.sequence.kb} KB, largest ${facts.sequence.maxFrameKb} KB`);
      console.log(findings.length ? findings.map((f) => `✗ ${f.rule}: ${f.detail}`).join('\n') : '✓ 3D gate numbers and budgets pass. The vision critic (agents/critic-3d.md) still judges realism.');
    }
    return findings.length ? 1 : 0;
  }

  if (!['render', 'sequence', 'export', 'draft'].includes(sub)) { console.error(`Unknown subcommand ${sub}\n${USAGE}`); return 2; }
  const scene = positionals[0];
  if (!scene || !existsSync(scene)) { console.error(`blender ${sub}: a scene file is required\n${USAGE}`); return 2; }
  const d = await needBlender(); if (!d.ok) return 2;
  const mode = { render: 'still', sequence: 'sequence', export: 'glb', draft: 'draft' }[sub];
  const out = resolve(flags.out || join(root, 'assets', '3d', basename(scene, '.py'), sub));
  mkdirSync(out, { recursive: true });
  const args = runnerArgs({ scene, mode, out, sizes: flags.sizes, samples: flags.samples, timeLimit: flags['time-limit'], frames: flags.frames, frameRange: flags['frame-range'], preset: flags.preset, engine: flags.engine, progress: join(out, 'progress.json'), textureSize: flags['texture-size'], glbBudgetKb: flags['budget-kb'], shot: flags.shot, options: options(flags) });
  console.log(`Blender ${d.version.string}: ${sub} ${basename(scene)} -> ${out}`);
  const r = await runBlender(d.path, args);
  if (r.code !== 0) { console.error(`Blender failed (exit ${r.code}):\n${r.tail.split('\n').slice(-15).join('\n')}`); return 2; }
  if (sub === 'draft') { for (const o of r.report?.outputs || []) if (o.path) console.log(`${o.size} ${o.width}x${o.height} ${o.seconds}s -> ${o.path}`); return 0; }
  const outs = r.report?.outputs || [];
  const id = flags.id || `${basename(scene, '.py')}-${sub}`;
  const entries = [];
  // manifest roles are unique, so the phone crop of a hero is its own role ("hero-phone")
  const roleFor = (role, size) => (size && size !== 'desktop' ? `${role}-${size}` : role);
  const meta = { scene, blender: d.version.string, title: flags.title, alt: flags.alt || `${flags.title || basename(scene, '.py').replace(/[_-]+/g, ' ')}, rendered in Blender` };
  if (sub === 'render' && !flags['no-encode']) {
    for (const o of outs.filter((x) => x.path)) {
      const widths = o.width >= 1600 ? [1440, Math.min(o.width, 2400)] : [Math.min(o.width, 780)];
      const e = encodeStill(o.path, join(out, 'web'), { widths });
      console.log(e.ok ? `  ${o.size}: ${o.seconds}s render · ${e.files.map((f) => `${basename(f.path)} ${f.kb} KB`).join(', ')}` : `  ${o.size}: ${e.reason}`);
      entries.push(stillEntry(root, { ...meta, id: `${id}-${o.size}`, role: roleFor(flags.role || 'hero', o.size), png: o.path, width: o.width, height: o.height, files: e.ok ? e.files : [], seconds: o.seconds, samples: o.samples }));
    }
  }
  if (sub === 'sequence' && !flags['no-encode']) {
    for (const o of outs.filter((x) => x.dir)) {
      const e = encodeSequence(o.dir, join(out, 'web'), { name: `${o.size}`, width: o.width });
      const b = e.ok ? checkBudgets({ sequenceDir: e.dir, phone: o.size === 'phone' }) : null;
      console.log(e.ok ? `  ${o.size}: ${o.frames} frames in ${o.seconds}s · webp ${e.kb} KB${e.mp4 ? ` · mp4 ${e.mp4.kb} KB (all-intra)` : ''}${b && !b.ok ? `\n  ✗ ${b.findings.map((f) => f.detail).join('; ')}` : ''}` : `  ${o.size}: ${e.reason}`);
      if (e.ok) entries.push(sequenceEntry(root, { ...meta, id: `${id}-${o.size}`, role: roleFor(flags.role || 'scroll-scrub', o.size), dir: e.dir, count: e.frames, width: o.width, height: o.height, mp4: e.mp4?.path, kb: e.kb, seconds: o.seconds }));
    }
  }
  if (sub === 'export') {
    for (const o of outs.filter((x) => x.glb)) {
      let glb = o.glb;
      if (!flags['no-pack']) {
        const p = gltfpack(o.glb, o.glb.replace(/\.glb$/, '.packed.glb'));
        if (p.ok && p.kb < o.kb) { glb = p.path; console.log(`  gltfpack: ${p.kb} KB (from ${o.kb} KB)`); }
      }
      const b = checkBudgets({ glb });
      console.log(`  ${basename(glb)} ${b.facts.glb.kb} KB, ${b.facts.glb.triangles} triangles, ${o.seconds}s${b.ok ? '' : `\n  ✗ ${b.findings.map((f) => f.detail).join('; ')}`}`);
      entries.push(modelEntry(root, { ...meta, id, role: flags.role || 'interactive', glb, kb: b.facts.glb.kb, triangles: b.facts.glb.triangles, seconds: o.seconds }));
    }
  }
  if (entries.length) console.log(`Recorded in ${recordAssets(root, entries)}`);
  return 0;
}

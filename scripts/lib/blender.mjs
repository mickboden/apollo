// Blender runtime for Apollo: find Blender, probe the Blender MCP add-on, run the bpy runner, encode
// renders for the web, and check web budgets. Zero-setup: every caller gets a clear "not installed"
// result instead of a crash, and the Director falls back to photos or a three.js stage.
import { existsSync, readdirSync, statSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname, basename, extname, relative, sep } from 'node:path';
import { homedir, platform as osPlatform } from 'node:os';
import { spawn, spawnSync } from 'node:child_process';
import { createConnection } from 'node:net';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const PLUGIN_ROOT = resolve(HERE, '..', '..');
export const RUNNER = join(PLUGIN_ROOT, 'scripts', 'blender', 'run.py');
export const EXAMPLES = join(PLUGIN_ROOT, 'scripts', 'blender', 'examples');
export const MIN_VERSION = [4, 2];
export const LTS_URL = 'https://www.blender.org/download/lts/';
export const MCP_PORT = 9876;

// Web budgets for 3D media (sizes after encoding).
export const BUDGETS = {
  glbKb: 2500,            // one product GLB, Draco + WebP (or meshopt + KTX2)
  glbTriangles: 250000,
  textureMax: 2048,
  sequenceDesktopKb: 8000, // all frames of one scroll-scrub at desktop size
  sequencePhoneKb: 4000,
  frameKb: 220,            // one webp frame, desktop
  stillKb: 600,            // one hero still per size (webp/avif)
};

export const PRESETS = {
  'product-studio': 'Seamless sweep, close key softbox, light-linked rim strips, a wash on the set; for objects you would shoot on a sweep (kit, gear, devices).',
  'tabletop-editorial': 'Real oak table and plaster wall, low window sun with a window-frame gobo, warm bounce; for home objects and still lifes.',
  'outdoor-hdri': 'An outdoor HDRI for light and reflections, a shadow catcher on the ground, sun matched to the HDRI; for things that live outside.',
  'abstract-hero': 'Dark void, coloured rims and an emissive accent; for tech hero objects and abstract forms (use sparingly).',
};

/** Candidate locations, most explicit first. */
export function candidates({ env = process.env, home = homedir(), platform = osPlatform(), cwd = process.cwd(), exists = existsSync, list = safeList } = {}) {
  const out = [];
  const add = (p, how) => { if (p && !out.some((c) => c.path === p)) out.push({ path: p, how }); };
  if (env.APOLLO_BLENDER) add(env.APOLLO_BLENDER, '$APOLLO_BLENDER');
  if (env.BLENDER) add(env.BLENDER, '$BLENDER');
  const exe = platform === 'win32' ? 'blender.exe' : 'blender';
  for (const dir of String(env.PATH || '').split(platform === 'win32' ? ';' : ':').filter(Boolean)) {
    const p = join(dir, exe); if (exists(p)) add(p, 'PATH');
  }
  for (const base of [join(cwd, '.apollo', 'tools'), join(home, '.apollo', 'tools'), join(PLUGIN_ROOT, '.apollo', 'tools')]) {
    for (const d of list(base).filter((n) => /^blender-/i.test(n)).sort().reverse()) {
      const p = platform === 'darwin' ? join(base, d, 'Blender.app', 'Contents', 'MacOS', 'Blender') : join(base, d, exe);
      if (exists(p)) add(p, 'apollo tools');
    }
  }
  if (platform === 'darwin') {
    add('/Applications/Blender.app/Contents/MacOS/Blender', 'Applications');
    add(join(home, 'Applications', 'Blender.app', 'Contents', 'MacOS', 'Blender'), '~/Applications');
  } else if (platform === 'win32') {
    const pf = env.ProgramFiles || 'C:\\Program Files';
    for (const d of list(join(pf, 'Blender Foundation')).sort().reverse()) add(join(pf, 'Blender Foundation', d, exe), 'Program Files');
  } else {
    add('/opt/blender/blender', '/opt'); add('/usr/local/blender/blender', '/usr/local');
    add('/snap/bin/blender', 'snap'); add('/var/lib/flatpak/exports/bin/org.blender.Blender', 'flatpak');
    add(join(home, '.local', 'share', 'flatpak', 'exports', 'bin', 'org.blender.Blender'), 'flatpak');
  }
  return out.filter((c) => c.how.startsWith('$') || exists(c.path));
}

function safeList(dir) { try { return readdirSync(dir); } catch { return []; } }

export function parseVersion(text) {
  const m = /Blender\s+(\d+)\.(\d+)(?:\.(\d+))?(\s+LTS)?/.exec(String(text || ''));
  if (!m) return null;
  return { major: +m[1], minor: +m[2], patch: +(m[3] || 0), lts: !!m[4], string: `${m[1]}.${m[2]}${m[3] ? '.' + m[3] : ''}${m[4] ? ' LTS' : ''}` };
}

export function versionOk(v, min = MIN_VERSION) {
  return !!v && (v.major > min[0] || (v.major === min[0] && v.minor >= min[1]));
}

/** Find a working Blender. Returns { ok, path, version, how, tried, problem, fix }. */
export function detect({ run = (p) => spawnSync(p, ['-b', '--factory-startup', '--version'], { encoding: 'utf8', timeout: 60000 }), ...opts } = {}) {
  const tried = [];
  for (const c of candidates(opts)) {
    const r = run(c.path);
    const v = parseVersion(`${r?.stdout || ''}\n${r?.stderr || ''}`);
    tried.push({ ...c, version: v?.string || null, error: r?.error ? String(r.error.message || r.error) : (v ? null : 'no version output') });
    if (v && versionOk(v)) return { ok: true, path: c.path, version: v, how: c.how, tried };
    if (v) tried.at(-1).error = `too old (need ${MIN_VERSION.join('.')}+)`;
  }
  const libs = tried.some((t) => /error while loading shared libraries|libGL|libX|libxkb|libSM/i.test(t.error || ''));
  return {
    ok: false, tried,
    problem: tried.length ? 'Blender was found but did not run' : 'Blender is not installed',
    fix: libs ? linuxLibsHint() : installHint(),
  };
}

export function linuxLibsHint() {
  return 'Blender needs a few system libraries on a headless Linux box: sudo apt-get install -y libgl1 libglx-mesa0 libgl1-mesa-dri libegl1 libegl-mesa0 libxi6 libxxf86vm1 libxfixes3 libxrender1 libxkbcommon0 libsm6';
}

export function installHint({ platform = osPlatform() } = {}) {
  if (platform === 'darwin') return `Install Blender 4.2 LTS or newer from ${LTS_URL} (or: brew install --cask blender), or point APOLLO_BLENDER at the binary.`;
  if (platform === 'win32') return `Install Blender 4.2 LTS or newer from ${LTS_URL} (or: winget install BlenderFoundation.Blender), or set APOLLO_BLENDER.`;
  return `Run: node scripts/cli.mjs blender install (downloads the current LTS into .apollo/tools), or install from ${LTS_URL} / snap install blender --classic, or set APOLLO_BLENDER. Headless boxes also need: ${linuxLibsHint().split(': ')[1]}`;
}

/** Linux x64 LTS tarball URL for `blender install`. */
export function ltsTarball(version = '5.2.5') {
  const [maj, min] = version.split('.');
  return `https://download.blender.org/release/Blender${maj}.${min}/blender-${version}-linux-x64.tar.xz`;
}

/** Is the blender-mcp add-on listening (Blender running with the add-on server started)? */
export function probeMcp({ host = 'localhost', port = Number(process.env.BLENDER_MCP_PORT || MCP_PORT), timeoutMs = 600 } = {}) {
  return new Promise((done) => {
    const s = createConnection({ host, port });
    const t = setTimeout(() => { s.destroy(); done({ ok: false, host, port, reason: 'timeout' }); }, timeoutMs);
    s.once('connect', () => {
      // the add-on speaks JSON over the socket: {"type": "get_scene_info", "params": {}}
      s.write(JSON.stringify({ type: 'get_scene_info', params: {} }));
    });
    let buf = '';
    s.on('data', (d) => {
      buf += d;
      try { const j = JSON.parse(buf); clearTimeout(t); s.destroy(); done({ ok: true, host, port, scene: j?.result?.name || null }); } catch { /* wait for more */ }
    });
    s.once('error', (e) => { clearTimeout(t); done({ ok: false, host, port, reason: e.code || e.message }); });
  });
}

/** Build the argv for the bpy runner. */
export function runnerArgs({ scene, mode = 'still', out, sizes, samples, timeLimit, frames, frameRange, preset, engine, progress, textureSize, glbBudgetKb, shot, options = {} }) {
  if (!scene) throw new Error('a scene file is required (see scripts/blender/examples/)');
  const a = ['-b', '--factory-startup', '--python-exit-code', '1', '-P', RUNNER, '--', '--scene', resolve(scene), '--mode', mode, '--out', resolve(out || 'blender-out')];
  const kv = { '--sizes': sizes, '--samples': samples, '--time-limit': timeLimit, '--frames': frames, '--frame-range': frameRange, '--preset': preset, '--engine': engine, '--progress': progress, '--texture-size': textureSize, '--glb-budget-kb': glbBudgetKb, '--shot': shot && typeof shot === 'object' ? JSON.stringify(shot) : shot };
  for (const [k, v] of Object.entries(kv)) if (v !== undefined && v !== null && v !== '') a.push(k, String(v));
  for (const [k, v] of Object.entries(options)) a.push('--option', `${k}=${v}`);
  return a;
}

/** Run Blender with the runner; streams "[apollo]" lines to onLine. Resolves { code, seconds, report }. */
export function runBlender(blender, args, { onLine = (l) => console.log(l), quiet = true } = {}) {
  return new Promise((done) => {
    const t0 = Date.now();
    const p = spawn(blender, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let tail = '';
    const feed = (d) => {
      for (const line of String(d).split('\n')) {
        if (!line.trim()) continue;
        tail = (tail + line + '\n').slice(-6000);
        if (!quiet || line.startsWith('[apollo]') || /Error|Traceback/.test(line)) onLine(line);
      }
    };
    p.stdout.on('data', feed); p.stderr.on('data', feed);
    p.on('close', (code) => {
      const outIdx = args.indexOf('--out');
      let report = null;
      try { report = JSON.parse(readFileSync(join(args[outIdx + 1], 'render.json'), 'utf8')); } catch { /* no report */ }
      done({ code, seconds: (Date.now() - t0) / 1000, report, tail });
    });
    p.on('error', (e) => done({ code: 2, seconds: 0, report: null, tail: String(e.message) }));
  });
}

export function hasFfmpeg() {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-encoders'], { encoding: 'utf8' });
  if (r.status !== 0) return null;
  return { webp: /libwebp/.test(r.stdout), avif: /libsvtav1|libaom-av1/.test(r.stdout), h264: /libx264/.test(r.stdout) };
}

function ff(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr.slice(-400)}`);
}

/** Web versions of a still: webp (+avif, jpg) at each width, Lanczos. */
export function encodeStill(png, outDir, { widths = [1440, 2400], formats = ['webp', 'avif', 'jpg'], quality = 82, name } = {}) {
  const enc = hasFfmpeg(); if (!enc) return { ok: false, reason: 'ffmpeg not found; use the PNG or install ffmpeg' };
  mkdirSync(outDir, { recursive: true });
  const stem = name || basename(png, extname(png));
  const files = [];
  for (const w of widths) {
    for (const f of formats) {
      if (f === 'avif' && !enc.avif) continue; if (f === 'webp' && !enc.webp) continue;
      const out = join(outDir, `${stem}-${w}.${f}`);
      const scale = `scale='min(${w},iw)':-2:flags=lanczos`;
      if (f === 'webp') ff(['-i', png, '-vf', scale, '-c:v', 'libwebp', '-quality', String(quality), '-compression_level', '6', out]);
      else if (f === 'avif') ff(['-i', png, '-vf', `${scale},format=yuv420p10le`, '-c:v', 'libsvtav1', '-crf', '30', '-preset', '6', '-frames:v', '1', out]);
      else ff(['-i', png, '-vf', scale, '-q:v', '3', out]);
      files.push({ path: out, width: w, format: f, kb: Math.round(statSync(out).size / 1024) });
    }
  }
  return { ok: true, files };
}

/** A scroll-scrub sequence: webp frames for canvas scrubbing plus an all-intra mp4 (every frame a keyframe,
 *  so video.currentTime scrubbing is instant both ways). */
export function encodeSequence(framesDir, outDir, { width, quality = 72, fps = 30, mp4 = true, name = 'seq' } = {}) {
  const enc = hasFfmpeg(); if (!enc) return { ok: false, reason: 'ffmpeg not found; frames stay as PNG' };
  const pngs = safeList(framesDir).filter((f) => /^\d{4}\.png$/.test(f)).sort();
  if (!pngs.length) return { ok: false, reason: `no frames in ${framesDir}` };
  const dir = join(outDir, name); mkdirSync(dir, { recursive: true });
  const scale = width ? `scale='min(${width},iw)':-2:flags=lanczos` : 'null';
  ff(['-start_number', '1', '-i', join(framesDir, '%04d.png'), '-vf', scale, '-c:v', 'libwebp', '-quality', String(quality), '-compression_level', '6', '-start_number', '1', join(dir, '%04d.webp')]);
  let total = 0; const frames = [];
  for (const f of safeList(dir).filter((x) => x.endsWith('.webp')).sort()) { const kb = statSync(join(dir, f)).size / 1024; total += kb; frames.push(f); }
  const res = { ok: true, dir, frames: frames.length, kb: Math.round(total), maxFrameKb: Math.round(Math.max(...frames.map((f) => statSync(join(dir, f)).size / 1024))) };
  if (mp4 && enc.h264) {
    const out = join(outDir, `${name}.mp4`);
    ff(['-framerate', String(fps), '-start_number', '1', '-i', join(framesDir, '%04d.png'), '-vf', `${scale === 'null' ? 'scale=trunc(iw/2)*2:trunc(ih/2)*2' : scale.replace(':-2', ':-2')},format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-g', '1', '-movflags', '+faststart', '-an', out]);
    res.mp4 = { path: out, kb: Math.round(statSync(out).size / 1024), allIntra: true };
  }
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify({ frames: frames.length, pattern: '%04d.webp', kb: res.kb }, null, 1));
  return res;
}

/** Read the JSON chunk of a GLB: triangle counts, textures, extensions. Pure JS, no deps. */
export function inspectGlb(buf) {
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('not a GLB');
  const len = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + len).toString('utf8'));
  let tris = 0;
  for (const m of json.meshes || []) for (const p of m.primitives || []) {
    const acc = json.accessors?.[p.indices];
    if (acc && (p.mode === undefined || p.mode === 4)) tris += acc.count / 3;
  }
  return {
    kb: Math.round(buf.length / 1024), triangles: Math.round(tris), meshes: (json.meshes || []).length,
    materials: (json.materials || []).length, images: (json.images || []).map((i) => i.mimeType || extname(i.uri || '')),
    extensions: json.extensionsUsed || [],
  };
}

/** Web budget check for a GLB / sequence dir / still. Returns { ok, findings[] }. */
export function checkBudgets({ glb, sequenceDir, phone = false, stills = [] } = {}, budgets = BUDGETS) {
  const findings = []; const facts = {};
  if (glb) {
    const g = inspectGlb(readFileSync(glb)); facts.glb = g;
    if (g.kb > budgets.glbKb) findings.push({ rule: 'glb-heavy', detail: `${basename(glb)} is ${g.kb} KB (budget ${budgets.glbKb} KB): lower --texture-size, decimate, or repack with gltfpack -cc -tc` });
    if (g.triangles > budgets.glbTriangles) findings.push({ rule: 'glb-triangles', detail: `${g.triangles} triangles (budget ${budgets.glbTriangles})` });
    if (!g.extensions.some((e) => /draco|meshopt/i.test(e))) findings.push({ rule: 'glb-uncompressed', detail: 'no Draco or meshopt geometry compression' });
    if (g.images.some((m) => /png/i.test(m))) findings.push({ rule: 'glb-png-textures', detail: 'PNG textures inside the GLB: export WebP or KTX2' });
  }
  if (sequenceDir) {
    const files = safeList(sequenceDir).filter((f) => /\.(webp|avif|jpe?g)$/i.test(f));
    const sizes = files.map((f) => statSync(join(sequenceDir, f)).size / 1024);
    const total = Math.round(sizes.reduce((a, b) => a + b, 0)); const max = Math.round(Math.max(0, ...sizes));
    facts.sequence = { frames: files.length, kb: total, maxFrameKb: max };
    const cap = phone ? budgets.sequencePhoneKb : budgets.sequenceDesktopKb;
    if (total > cap) findings.push({ rule: 'sequence-heavy', detail: `${files.length} frames, ${total} KB (budget ${cap} KB): fewer frames, lower quality or width, or the all-intra mp4` });
    if (!phone && max > budgets.frameKb) findings.push({ rule: 'frame-heavy', detail: `largest frame ${max} KB (budget ${budgets.frameKb} KB)` });
    if (files.length && files.length < 24) findings.push({ rule: 'sequence-choppy', detail: `${files.length} frames: scrubbing will step; render 48+` });
  }
  for (const s of stills) {
    const kb = Math.round(statSync(s).size / 1024);
    if (/\.(webp|avif|jpe?g)$/i.test(s) && kb > budgets.stillKb) findings.push({ rule: 'still-heavy', detail: `${basename(s)} ${kb} KB (budget ${budgets.stillKb} KB)` });
    if (/\.png$/i.test(s)) findings.push({ rule: 'still-png', detail: `${basename(s)}: ship webp/avif, not the render PNG` });
  }
  return { ok: findings.length === 0, findings, facts };
}

/** Optional repack with gltfpack (meshopt + KTX2 when its basisu is built in). */
export function gltfpack(input, output, { textures = true } = {}) {
  const bin = spawnSync('gltfpack', ['-h'], { encoding: 'utf8' });
  if (bin.error) return { ok: false, reason: 'gltfpack not installed (npm i -g gltfpack)' };
  const args = ['-i', input, '-o', output, '-cc'];
  if (textures) args.push('-tc');
  let r = spawnSync('gltfpack', args, { encoding: 'utf8' });
  if (r.status !== 0 && textures) { r = spawnSync('gltfpack', ['-i', input, '-o', output, '-cc'], { encoding: 'utf8' }); }
  if (r.status !== 0) return { ok: false, reason: r.stderr.slice(-300) };
  return { ok: true, path: output, kb: Math.round(statSync(output).size / 1024) };
}

/** Add Blender outputs to the project asset manifest (.design/assets.json). */
// --- the asset manifest (.design/assets.json, version 2; skills/director/references/assets.md "The manifest").
// Blender writes entries with source "blender": stills as kind "photo" (so a page fills them like any photo),
// sequences as kind "sequence" with frames { pattern, count, fps }, models as kind "model" with glb. Paths are
// project-relative. Upsert matches the manifest's rule: same id and role is replaced, and a role is held by one
// entry. The licence is optional for source "blender" (licenceClass "own").
export const MANIFEST_VERSION = 2;
const rel = (root, p) => (p && !/^https?:/.test(p) ? relative(resolve(root), resolve(p)).split(sep).join('/') : p || null);
const titleOf = (scene) => basename(String(scene || 'render'), '.py').replace(/[_-]+/g, ' ').replace(/^./, (c) => c.toUpperCase());
function common(root, { id, role, scene, title, alt, blender, seconds, samples, slot }) {
  return {
    id: id.startsWith('blender:') ? id : `blender:${id}`, source: 'blender', provider: 'blender', slot: slot || null, role: role || null,
    title: title || titleOf(scene), creator: 'Blender render (Apollo)', licence: 'own render', licenceClass: 'own',
    alt: alt || '', added: new Date().toISOString(),
    render: { scene: scene ? basename(scene) : null, blender: blender || null, seconds: seconds ?? null, samples: samples ?? null },
  };
}
/** A rendered still as a manifest photo: files grouped per width ({ width, height, webp, avif?, jpg? }). */
export function stillEntry(root, { png, width, height, files = [], ...o }) {
  const byW = new Map();
  for (const f of files) {
    const w = f.width; const e = byW.get(w) || { width: w, height: Math.round((w * height) / width) };
    e[f.format || extname(f.path).slice(1)] = rel(root, f.path); byW.set(w, e);
  }
  return { ...common(root, o), kind: 'photo', slot: o.slot || 'hero-product', raw: rel(root, png), width, height, files: [...byW.values()].sort((a, b) => a.width - b.width), focus: o.focus || null, crop: null };
}
/** A scroll-scrub sequence: frames.pattern is project-relative (e.g. assets/3d/vase/seq/desktop/%04d.webp). */
export function sequenceEntry(root, { dir, count, fps = 30, width, height, mp4, kb, ...o }) {
  return { ...common(root, o), kind: 'sequence', frames: { pattern: rel(root, join(dir, '%04d.webp')), count, fps }, width, height, mp4: rel(root, mp4), kb: kb ?? null };
}
/** A realtime model: the optimised GLB. */
export function modelEntry(root, { glb, kb, triangles, ...o }) {
  return { ...common(root, o), kind: 'model', glb: rel(root, glb), kb: kb ?? null, triangles: triangles ?? null };
}
/** The manifest's own validation rules for an entry (mirrors validateEntry in scripts/lib/manifest.mjs). */
export function manifestProblems(e) {
  const why = [];
  if (!e.id) why.push('id missing');
  if (!['photo', 'model', 'hdri', 'texture', 'sequence', 'video'].includes(e.kind)) why.push(`kind "${e.kind}"`);
  if (e.source !== 'blender') why.push('source not blender');
  if (e.kind === 'photo' && !e.alt) why.push('alt missing');
  if (e.kind === 'photo' && !(e.files?.length || e.raw)) why.push('no file: raw or files');
  if (e.kind === 'sequence' && !e.frames?.pattern) why.push('frames.pattern missing');
  if (e.kind === 'model' && !e.glb) why.push('glb missing');
  return why;
}
export function recordAssets(root, entries) {
  const p = join(resolve(root), '.design', 'assets.json');
  let m = { version: MANIFEST_VERSION, assets: [] };
  try { m = JSON.parse(readFileSync(p, 'utf8')); } catch { /* new manifest */ }
  if (!Array.isArray(m.assets)) m.assets = [];
  for (const e of entries) {
    const bad = manifestProblems(e);
    if (bad.length) throw new Error(`manifest entry ${e.id}: ${bad.join(', ')}`);
    m.assets = m.assets.filter((a) => !(a.id === e.id && (a.role || null) === (e.role || null)) && !(e.role && a.role === e.role)).concat(e);
  }
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, `${JSON.stringify({ ...m, version: MANIFEST_VERSION, assets: m.assets }, null, 2)}\n`);
  return p;
}

// `assets build`: grade every picked photo to one look and write its responsive renditions.
// 1. measure each photo (after its crop) in the lab; 2. the set's target from gradeTarget(look);
// 3. one LUT per photo (grade.mjs), applied in the lab; 4. WebP (always) and AVIF (when an encoder exists) at
// widths up to the photo's own width; 5. measure the graded set again: the spread of warmth (b*) and
// colourfulness (C*) before and after goes into the manifest, the numbers imagery's mixed-grade reads.
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve, relative, sep } from 'node:path';
import { readManifest, writeManifest } from './manifest.mjs';
import { gradeTarget, gradeParams, buildLut, spread, LOOKS } from './grade.mjs';
import { openLab, analyse, processImage, widthsFor, findAvifEncoder } from './imagelab.mjs';

const SLOT_MAX = { 'hero-product': 2400, landscape: 2400, texture: 2400, portrait: 1600, detail: 1600 };
const safe = (s) => String(s).replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 48);

export async function buildAssets(root = '.', { look = 'natural', out, only, strength, browser, log = () => {}, avif = findAvifEncoder() } = {}) {
  if (!LOOKS[look]) throw new Error(`unknown look "${look}" (${Object.keys(LOOKS).join(', ')})`);
  const R = resolve(root); const m = readManifest(R);
  const outDir = resolve(R, out || 'assets/img');
  const photos = m.assets.filter((a) => a.kind === 'photo' && a.raw && a.grade !== false && (!only || only.includes(a.role)));
  if (!photos.length) return { manifest: m, built: [], note: 'no picked photos with a raw file (assets pick first)' };
  const lab = await openLab({ browser });
  try {
    const bufs = new Map();
    for (const a of photos) {
      const p = resolve(R, a.raw); if (!existsSync(p)) throw new Error(`${a.role || a.id}: raw file missing (${a.raw})`);
      bufs.set(a, readFileSync(p));
      a.labCropped = await analyse(lab, bufs.get(a), { crop: a.crop, atWidth: SLOT_MAX[a.slot] || 2400 });
    }
    const before = photos.map((a) => a.labCropped);
    const target = gradeTarget(before, { look });
    const built = [];
    for (const a of photos) {
      const params = gradeParams(a.labCropped, target, strength ? { strength } : {});
      const lut = buildLut(params);
      const name = safe(a.role || a.id);
      const r = await processImage(lab, bufs.get(a), { crop: a.crop, lut, widths: widthsFor(a.labCropped.width, { max: SLOT_MAX[a.slot] || 2400 }), outDir, name, avif });
      a.files = r.files.map((f) => ({ width: f.width, height: f.height, webp: relative(R, f.webp).split(sep).join('/'), ...(f.avif ? { avif: relative(R, f.avif).split(sep).join('/') } : {}), bytes: f.bytes }));
      a.grade = { look, params }; a.modified = [a.crop ? 'cropped' : null, 'graded'].filter(Boolean).join(', ');
      a.width = r.width; a.height = r.height;
      const largest = r.files[r.files.length - 1];
      a.labGraded = await analyse(lab, readFileSync(largest.webp), { atWidth: largest.width });
      built.push(a); log(`  ${a.role || a.id}: ${r.files.map((f) => f.width).join('/')}px${r.avif ? ' webp+avif' : ' webp'} · wb ${params.da},${params.db} sat ×${params.sat}`);
    }
    m.grade = { look, why: LOOKS[look].why, target: { a: +target.a.toFixed(2), b: +target.b.toFixed(2), C: +target.C.toFixed(2), L50: target.L50 }, spreadBefore: spread(before), spreadAfter: spread(built.map((a) => a.labGraded)), avif: avif || null, at: new Date().toISOString() };
    for (const a of photos) delete a.labCropped;
    writeManifest(R, m);
    return { manifest: m, built, outDir };
  } finally { await lab.close(); }
}

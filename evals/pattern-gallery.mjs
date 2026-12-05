#!/usr/bin/env node
// The pattern gallery: every pattern of the library live, for the rater to score, keep or drop.
//
//   node evals/pattern-gallery.mjs build [--dir <library>] [--out <file>] [--id <label>] [--only a,b] [--before <dir>] [--notes <json>]
//   node evals/pattern-gallery.mjs read <export.md | -> [--json]
//
// build writes one self-contained page (default evals/out/pattern-gallery.html): each demo inlined (pattern.css,
// pattern.js and every assets/<file> as a data URI) into an iframe srcdoc, light and dark (the theme is pre-set on
// <html>), Desktop 1440 / Laptop 1024 / Phone 390, loaded the first time it is shown at full size. Per pattern: a
// 1–7 score, keep or drop and a comment, kept in localStorage, and Export verdicts gives text to paste back.
// --before <dir> holds the versions the rater last saw (<dir>/<name>/demo.html ...): a pattern whose demo changed gets
// Before and Before | After views (B flips), and --notes <file.json> ({name: "what changed"}) is shown beside it.
// Assets are carried once by content hash, so Before and After share them.
// read parses that text: the scores, what to keep and what to drop (drop = move the folder out of the library).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from '../scripts/lib/args.mjs';
import { galleryData, galleryHtml, parseGalleryExport } from './lib/pattern-gallery.mjs';

const USAGE = 'Usage: node evals/pattern-gallery.mjs build [--dir <library>] [--out <file>] [--id <label>] [--only a,b] [--before <dir>] [--notes <json>]\n       node evals/pattern-gallery.mjs read <export.md | -> [--json]';
const here = dirname(new URL(import.meta.url).pathname);

let parsed;
try { parsed = parseArgs(process.argv.slice(2), { string: ['dir', 'out', 'id', 'only', 'before', 'notes'], boolean: ['json'] }); } catch (e) { console.error(`${e.message}\n${USAGE}`); process.exit(2); }
const { flags, positionals: [cmd, arg] } = parsed;
try {
  if (cmd === 'build') {
    const data = galleryData({ dir: flags.dir && resolve(flags.dir), id: flags.id, only: flags.only?.split(',').map((s) => s.trim()),
      before: flags.before && resolve(flags.before), notes: flags.notes ? JSON.parse(readFileSync(resolve(flags.notes), 'utf8')) : {} });
    const html = galleryHtml(data);
    const out = resolve(flags.out || join(here, 'out', 'pattern-gallery.html'));
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, html);
    console.log(`${out}  ${(html.length / 1024).toFixed(0)} KB, ${data.patterns.length} patterns, ${Object.keys(data.assets).length} assets`);
    for (const p of data.patterns) console.log(`  ${p.name.padEnd(22)} ${(p.html.length / 1024).toFixed(0)} KB${p.changed ? `  changed (before ${(p.before.length / 1024).toFixed(0)} KB)` : ''}`);
  } else if (cmd === 'read' && arg) {
    const v = parseGalleryExport(readFileSync(arg === '-' ? 0 : resolve(arg), 'utf8'));
    if (flags.json) console.log(JSON.stringify(v, null, 2));
    else {
      for (const [n, r] of Object.entries(v)) console.log(`${n.padEnd(22)} ${String(r.score || '-').padStart(2)}  ${(r.verdict || '-').padEnd(5)} ${r.comment}`);
      const scored = Object.values(v).filter((r) => r.score);
      console.log(`keep: ${Object.keys(v).filter((n) => v[n].verdict === 'keep').join(', ') || '-'}`);
      console.log(`drop: ${Object.keys(v).filter((n) => v[n].verdict === 'drop').join(', ') || '-'}`);
      if (scored.length) console.log(`mean score (1–7) ${(scored.reduce((s, r) => s + r.score, 0) / scored.length).toFixed(2)} over ${scored.length}`);
    }
  } else { console.error(USAGE); process.exitCode = 2; }
} catch (e) { console.error(e.message); process.exitCode = 1; }

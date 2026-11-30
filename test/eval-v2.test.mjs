// Generator v2 (round 3 on): real images allowed for both arms, designed Refine/Fix start pages,
// old seeds still reproducible, and sheets that wait for images.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { GENERATOR_VERSION, IMAGE_RULES_V2, fixtureFor, generateCases, loadHistory, promptText, recordHistory, versionFor } from '../evals/creative/generate.mjs';
import { ARTIFACTS, DEFECTS, DOMAINS } from '../evals/creative/axes.mjs';
import { fixtureHtmlV2 } from '../evals/creative/fixture-v2.mjs';
import { findChrome, launch } from '../scripts/lib/cdp.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const skip = findChrome(process.env) ? false : 'Chrome not installed';
const committed = () => loadHistory(join(here, '../evals/creative/history.json'));
const FIXTURE_ARTIFACTS = ARTIFACTS.filter((a) => a.lanes.some((l) => l !== 'new'));
const brand = { name: 'Quorrel Works', premise: 'Quorrel Works sends rope-access crews to clean the glass of high-rise towers.' };
const v2Page = (artifact, defect, i = 0) => fixtureHtmlV2({ id: `t-${artifact.id}-${defect}`, artifact, brand, domain: DOMAINS[i % DOMAINS.length], defect, quirk: 'It is run as a cooperative.', audience: DOMAINS[i % DOMAINS.length].audiences[0] });

test('seeds recorded before v2 keep generator 1; new seeds get the current version', () => {
  const h = committed();
  assert.equal(GENERATOR_VERSION, 2);
  assert.equal(versionFor(h, 1), 1);
  assert.equal(versionFor(h, 2), 1);
  assert.equal(versionFor(h, 999), 2);
  assert.equal(versionFor(h, 1, 2), 2, 'an explicit version wins');
  assert.throws(() => versionFor(h, 1, 7), /unknown generator version/);
  for (const c of generateCases({ seed: 1, history: h })) assert.equal(c.generator, undefined, 'v1 case.json stays byte-identical');
  for (const c of generateCases({ seed: 999, history: h })) assert.equal(c.generator, 2);
});

test('the version changes the prompt and start page, never which cases a seed draws', () => {
  for (const seed of [3, 4, 5, 11]) {
    const strip = (cs) => cs.map(({ generator, ...c }) => c);
    assert.deepEqual(strip(generateCases({ seed, generator: 1 })), strip(generateCases({ seed, generator: 2 })));
  }
});

test('a v2 seed is recorded with its version and regenerates as v2 after later seeds', () => {
  let h = { version: 1, entries: [] };
  h = recordHistory(h, generateCases({ seed: 1, history: h, generator: 1 }));
  const s5 = generateCases({ seed: 5, history: h });
  h = recordHistory(h, s5);
  assert.ok(h.entries.filter((e) => e.seed === 5).every((e) => e.generator === 2));
  assert.ok(h.entries.filter((e) => e.seed === 1).every((e) => e.generator === undefined));
  h = recordHistory(h, generateCases({ seed: 6, history: h }));
  assert.deepEqual(generateCases({ seed: 5, history: h }), s5);
  assert.deepEqual(generateCases({ seed: 1, history: h }).map(promptText), generateCases({ seed: 1, generator: 1, history: h }).map(promptText));
});

test('the image rule is in every v2 prompt, identical for both arms, with hosts, credit and a size cap', () => {
  const [rule] = IMAGE_RULES_V2;
  for (const w of ['images.unsplash.com', 'images.pexels.com', 'credit', 'HTML comment', 'at most 8', '1600px', '500 KB']) assert.ok(rule.includes(w), w);
  for (let s = 3; s <= 20; s++) for (const c of generateCases({ seed: s })) {
    const p = promptText(c);
    assert.ok(p.includes(`- ${rule}`), c.id);
    assert.doesNotMatch(p, /Images only as inline SVG/, c.id);
  }
  for (const c of generateCases({ seed: 1, history: committed() })) assert.match(promptText(c), /Images only as inline SVG, CSS or data: URIs/, 'old seeds keep the old rule');
});

test('the CLI accepts --generator and reproduces an old batch under v1', () => {
  const out = mkdtempSync(join(tmpdir(), 'apollo-gen-'));
  const r = spawnSync(process.execPath, [join(here, '../evals/creative/generate.mjs'), '--seed', '2', '--generator', '1', '--no-history', '--json'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const bad = spawnSync(process.execPath, [join(here, '../evals/creative/generate.mjs'), '--seed', '2', '--generator', '9', '--no-history', '--out', out], { encoding: 'utf8' });
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /unknown generator version 9/);
});

test('v2 start pages are designed pages, not placeholders, for every Refine/Fix artifact and defect', () => {
  let i = 0;
  for (const a of FIXTURE_ARTIFACTS) for (const d of [null, ...DEFECTS.map((x) => x.id)]) {
    const html = v2Page(a, d, i++);
    const id = `${a.id}/${d}`;
    assert.doesNotMatch(html, /lorem|ipsum|go here|placeholder|Short text about|Details about|TODO|xxx/i, id);
    assert.match(html, /<h1>[^<]{6,}<\/h1>/, `${id}: a real headline`);
    assert.ok((html.match(/<h2>[^<]{3,}<\/h2>/g) || []).length >= 1 && (html.match(/<h3>[^<]{3,}<\/h3>/g) || []).length >= 3, `${id}: real section and card headings`);
    assert.match(html, /fonts\.googleapis\.com\/css2\?family=/, `${id}: a real type pairing`);
    assert.match(html, /--accent: #[0-9A-F]{6}/i, `${id}: a palette`);
    assert.match(html, /:focus-visible/, `${id}: interaction states`);
    assert.ok((html.match(/\{[^}]*\}/g) || []).length > 60, `${id}: real styling`);
    assert.doesNotMatch(html, /system-ui, sans-serif; background: #F4F4F5; color: #1A1C21/, `${id}: not the v1 grey page`);
  }
});

test('v2 start pages keep the planted problem', () => {
  const a = ARTIFACTS.find((x) => x.id === 'landing');
  assert.match(v2Page(a, 'stutter'), /transition: left 700ms[\s\S]*id="open"[\s\S]*offsetWidth/);
  assert.match(v2Page(a, 'phone-overflow'), /min-width: 980px[\s\S]*class="facts"/);
  assert.match(v2Page(a, 'contrast-targets'), /min-height: 18px/);
  assert.match(v2Page(a, 'overlap'), /\.hero \.copy \{ position: absolute/);
  for (const d of [null, 'stutter', 'phone-overflow', 'contrast-targets', 'overlap']) assert.equal(v2Page(a, d), v2Page(a, d), 'deterministic');
});

test('fixtureFor follows the case version: v1 cases keep the old page byte for byte', () => {
  const [v1] = generateCases({ seed: 1, history: committed() }).filter((c) => c.fixture);
  const committedPage = readFileSync(join(here, '../evals/creative/examples/seed-1', v1.id, v1.fixture), 'utf8');
  assert.equal(fixtureFor(v1), committedPage);
  assert.notEqual(fixtureFor({ ...v1, generator: 2 }), committedPage);
});

test('v2 start pages render clean, and each defect shows its own symptom', { skip, timeout: 240000 }, async () => {
  const { renderMatrix } = await import('../scripts/lib/render.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'apollo-fx-'));
  const browser = await launch();
  try {
    let i = 0;
    for (const a of FIXTURE_ARTIFACTS) {
      const clean = join(dir, `${a.id}.html`); writeFileSync(clean, v2Page(a, null, i));
      const r = await renderMatrix(clean, { outDir: join(dir, `r-${a.id}`), themes: ['light'], zoom: [], browser });
      assert.deepEqual(r.findings.map((f) => `${f.rule}@${f.width} ${f.selector}`), [], `${a.id}: clean page`);
      const has = async (defect, rule, width) => {
        const f = join(dir, `${a.id}-${defect}.html`); writeFileSync(f, v2Page(a, defect, i));
        const rr = await renderMatrix(f, { outDir: join(dir, `r-${a.id}-${defect}`), widths: [width], themes: ['light'], zoom: [], browser });
        assert.ok(rr.findings.some((x) => x.rule === rule), `${a.id} ${defect}: expected ${rule} at ${width}`);
      };
      await has('phone-overflow', 'h-scroll', 390);
      await has('overlap', 'overlap', 768);
      await has('contrast-targets', 'small-target', 390);
      i++;
    }
  } finally { await browser.close(); }
});

// A tiny image server: /slow answers after 1.2 s, /never never answers.
function imageServer() {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const server = createServer((req, res) => {
    if (req.url.startsWith('/slow')) setTimeout(() => { res.writeHead(200, { 'content-type': 'image/png' }); res.end(png); }, 1200);
    else if (req.url.startsWith('/never')) { /* hang */ }
    else { res.writeHead(404); res.end(); }
  });
  return new Promise((r) => server.listen(0, '127.0.0.1', () => r({ server, base: `http://127.0.0.1:${server.address().port}` })));
}

test('sheets wait for images before the shot, with a time limit', { skip, timeout: 90000 }, async () => {
  const { shootStatic, waitForImages } = await import('../evals/lib/shoot.mjs');
  const { server, base } = await imageServer();
  const dir = mkdtempSync(join(tmpdir(), 'apollo-img-'));
  const browser = await launch();
  try {
    const slow = join(dir, 'slow.html');
    writeFileSync(slow, `<!doctype html><body style="margin:0"><img loading="lazy" src="${base}/slow.png" style="width:200px;height:200px;margin-top:2000px"></body>`);
    const r = await shootStatic(browser, slow, { width: 800, height: 600, capHeight: 3000 }, join(dir, 'slow.png'));
    assert.deepEqual({ total: r.images.total, loaded: r.images.loaded, timedOut: r.images.timedOut }, { total: 1, loaded: 1, timedOut: false }, 'the slow image arrived before the shot');

    const never = join(dir, 'never.html');
    writeFileSync(never, `<!doctype html><body><img src="${base}/never.png" width="10" height="10"></body>`);
    const page = await browser.newPage();
    try {
      await page.goto(`file://${never}`, { until: 'dom', timeoutMs: 10000 });
      const t0 = Date.now();
      const w = await waitForImages(page, { timeoutMs: 1500 });
      assert.ok(Date.now() - t0 < 6000, 'gave up at the time limit');
      assert.equal(w.timedOut, true);
      assert.equal(w.pending, 1);
    } finally { await page.close().catch(() => {}); }
  } finally { await browser.close(); server.closeAllConnections?.(); server.close(); }
});

test('the sheet says when an image never arrived', async () => {
  const { sheetHtml } = await import('../evals/lib/sheets.mjs');
  const shot = (images) => ({ src: 'x.png', height: 100, fullHeight: 100, images });
  const html = sheetHtml({ id: 'c', summary: 's', motion: false, A: { desktop: shot({ total: 3, loaded: 1, failed: 1, pending: 1, timedOut: true }), phone: shot() }, B: { desktop: shot({ total: 2, loaded: 2, failed: 0, pending: 0 }), phone: shot() } });
  assert.match(html, /2 of 3 images did not load in time/);
  assert.equal((html.match(/images did not load/g) || []).length, 1);
});

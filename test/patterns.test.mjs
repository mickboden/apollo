import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { findChrome, launch } from '../scripts/lib/cdp.mjs';
import { checkPage, colorsIn, copyIn, fontsIn, hex6, indexTable, loadPatterns, PATTERNS_DIR, pickPatterns, statusLabel, validatePattern } from '../scripts/lib/patterns.mjs';
import { MARKER_ATTRS, stripMarkers } from '../evals/lib/rater.mjs';
import { galleryData, galleryHtml, inlineDemo, parseGalleryExport } from '../evals/lib/pattern-gallery.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const FIX = join(root, 'test', 'fixtures', 'patterns');
const LIB = join(FIX, 'lib');
const PAGES = join(FIX, 'pages');
const cli = (...a) => spawnSync(process.execPath, [join(root, 'scripts/cli.mjs'), ...a], { encoding: 'utf8' });
const read = (p) => readFileSync(join(root, p), 'utf8');

test('colour, font and copy readers', () => {
  assert.equal(hex6('#ABC'), '#aabbcc');
  assert.equal(hex6('#12345678'), '#123456');
  assert.equal(hex6('red'), null);
  assert.deepEqual([...colorsIn('a{color:#F2E6D0;background:rgba(18, 90, 120, .5)}')], ['#f2e6d0', '#125a78']);
  assert.deepEqual([...fontsIn('h1{font-family:"Familjen Grotesk", system-ui, sans-serif} :root{--font-body: Literata, serif}')].sort(), ['familjen grotesk', 'literata']);
  assert.ok(fontsIn('<link href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@700&family=Geist&display=swap">').has('big shoulders display'));
  assert.match(copyIn('<h1>The&nbsp;ferry <em>leaves</em></h1><script>const t = "Hidden line";</script>'), /the ferry leaves .*hidden line/);
});

test('the fixture library validates; a broken pattern lists every problem', () => {
  const lib = loadPatterns(LIB);
  assert.deepEqual(lib.map((p) => p.name), ['tide-wipe']);
  assert.deepEqual(validatePattern(lib[0]), []);
  const tmp = mkdtempSync(join(tmpdir(), 'patterns-'));
  cpSync(join(LIB, 'tide-wipe'), join(tmp, 'broken'), { recursive: true });
  const meta = JSON.parse(readFileSync(join(tmp, 'broken', 'pattern.json'), 'utf8'));
  meta.name = 'broken'; meta.fingerprint.copy = ['short'];
  writeFileSync(join(tmp, 'broken', 'pattern.json'), JSON.stringify(meta));
  const demo = readFileSync(join(tmp, 'broken', 'demo.html'), 'utf8')
    .replace('gsap@3.15.1', 'gsap@3.12.0').replace('data-pattern="tide-wipe"', 'data-pattern="broken"')
    .replace('assets/harbour.png', 'assets/missing.webp').replace('</head>', '<style>[data-pattern]{color:red}</style></head>');
  writeFileSync(join(tmp, 'broken', 'demo.html'), demo);
  writeFileSync(join(tmp, 'broken', 'README.md'), '# Broken\n\n**Inspired by:** x\n');
  const probs = validatePattern(loadPatterns(tmp)[0]).join('\n');
  for (const re of [/fingerprint\.copy/, /pin gsap at @3\.15\.1/, /assets\/missing\.webp is referenced but missing/, /markers carry no styling/, /\*\*Use when:\*\*/, /## Adapt it/, /\*\*Type:\*\* knob/, /Never ship the demo look/]) assert.match(probs, re);
});

test('judge standing: kept needs 5+, candidate is a 4, and the index shows it', () => {
  const p = loadPatterns(join(FIX, 'lib'))[0];
  const withJudge = (judge) => validatePattern({ ...p, meta: { ...p.meta, judge } });
  assert.deepEqual(withJudge({ score: 5, status: 'kept' }), []);
  assert.deepEqual(withJudge({ score: 4, status: 'candidate' }), []);
  assert.match(withJudge({ score: 4, status: 'kept' }).join('\n'), /kept" needs a judge score of 5/);
  assert.match(withJudge({ score: 3, status: 'candidate' }).join('\n'), /candidate" is for a judge score of 4/);
  assert.match(withJudge({ score: 5, status: 'maybe' }).join('\n'), /judge.status/);
  assert.equal(statusLabel({ judge: { score: 4, status: 'candidate' } }), 'candidate (judge 4)');
  assert.match(indexTable([{ ...p, meta: { ...p.meta, judge: { score: 6, status: 'kept' } } }]), /\| kept \(judge 6\) \|$/m);
});

test('patterns check: the demo look shipped unadapted fails; an adapted page passes', () => {
  const run = (f) => checkPage(join(PAGES, f), { dir: LIB });
  const un = run('unadapted.html');
  assert.deepEqual(un.used, ['tide-wipe']);
  assert.equal(un.findings.length, 1);
  assert.equal(un.findings[0].rule, 'pattern-unadapted');
  assert.match(un.findings[0].message, /assets \(harbour\.png\).*copy.*type \(familjen grotesk\) and palette/i);
  const ad = run('adapted.html');
  assert.deepEqual(ad.used, ['tide-wipe']);
  assert.deepEqual(ad.findings, []);
  const fo = run('font-only.html');
  assert.deepEqual(fo.findings, [], 'the demo font alone is a note, not a failure');
  assert.equal(fo.notes[0].rule, 'pattern-demo-trace');
  assert.match(run('palette-and-font.html').findings[0]?.message || '', /type \(familjen grotesk\) and palette/i, 'rgb() and upper-case hex count');
  assert.match(run('renamed-asset.html').findings[0]?.message || '', /assets \(harbour\.png\)/, 'a renamed copy of the demo photo is caught by its bytes');
  assert.match(run('copy-in-script.html').findings[0]?.message || '', /copy \("Four crossings a day from the north quay"\)/, 'demo copy written by a script counts');
  assert.equal(checkPage(join(PAGES, 'nope.html'), { dir: LIB }), null);
});

test('patterns CLI: list, show, pick, check and validate exit codes', () => {
  const d = ['--dir', LIB];
  assert.equal(cli('patterns', 'list', ...d).status, 0);
  assert.match(cli('patterns', 'list', ...d).stdout, /tide-wipe/);
  assert.match(cli('patterns', 'show', 'tide-wipe', ...d).stdout, /## Adapt it/);
  assert.equal(cli('patterns', 'show', 'nope', ...d).status, 2);
  const pick = cli('patterns', 'pick', '--brief', 'A harbour town scroll story for a ferry line', '--json', ...d);
  assert.equal(pick.status, 0);
  assert.deepEqual(JSON.parse(pick.stdout).map((p) => p.name), ['tide-wipe']);
  assert.deepEqual(pickPatterns('a tax dashboard for accountants', { dir: LIB }), []);
  assert.match(cli('patterns', 'pick', '--brief', 'a tax dashboard', ...d).stdout, /No pattern fits/);
  assert.equal(cli('patterns', 'pick', ...d).status, 2, 'pick needs --brief');
  const bad = cli('patterns', 'check', join(PAGES, 'unadapted.html'), ...d);
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /FAIL pattern-unadapted/);
  assert.equal(cli('patterns', 'check', join(PAGES, 'adapted.html'), ...d).status, 0);
  assert.equal(cli('patterns', 'check', join(PAGES, 'nope.html'), ...d).status, 2, 'an unreadable page is not a pass');
  assert.equal(cli('patterns', 'validate', ...d).status, 0);
  assert.match(cli('patterns', 'index', ...d).stdout, /\| \[tide-wipe\]\(tide-wipe\/README\.md\) \| A fixture pattern/);
  assert.equal(cli('patterns', 'frob', ...d).status, 2);
  assert.match(cli('--help').stdout, /\bpatterns\b/);
});

test('the library: every pattern validates, and a pattern\'s own demo fails its unadapted check', () => {
  const lib = loadPatterns(PATTERNS_DIR);
  for (const p of lib) assert.deepEqual(validatePattern(p), [], p.name);
  for (const p of lib) assert.ok(['kept', 'candidate'].includes(p.meta.judge?.status), `${p.name}: pattern.json needs judge {score, status} (kept 5+ or candidate 4)`);
  for (const p of lib) {
    const r = checkPage(p.demo);
    assert.ok(r.used.includes(p.name), `${p.name}: demo carries its data-pattern marker`);
    assert.ok(r.findings.some((f) => f.pattern === p.name && f.rule === 'pattern-unadapted'), `${p.name}: its own demo look is recognised`);
  }
  const index = existsSync(join(PATTERNS_DIR, 'README.md')) ? readFileSync(join(PATTERNS_DIR, 'README.md'), 'utf8') : '';
  assert.ok(index.includes(indexTable(lib)), 'skills/screens/patterns/README.md has the current index (cli.mjs patterns index --write)');
});

test('the library is wired into the Director, the screens and motion specialists and the gates', () => {
  for (const f of ['skills/director/SKILL.md', 'skills/director/references/lanes/new.md', 'skills/director/references/lanes/refine.md', 'agents/screens.md', 'agents/motion.md']) {
    const t = read(f);
    assert.match(t, /patterns pick/, `${f} looks the library up (cli.mjs patterns pick)`);
    assert.match(t, /never (?:ship )?the demo look|demo look never ships/i, `${f} says to adapt, never the demo look`);
  }
  assert.match(read('skills/director/references/gates.md'), /patterns check/);
  assert.match(read('skills/director/references/gates.md'), /pattern-unadapted/);
  assert.match(read('skills/director/references/contract.md'), /pattern/i);
});

test('the rater strips data-pattern from judged copies', () => {
  assert.ok(MARKER_ATTRS.includes('data-pattern'));
  assert.equal(stripMarkers('<section class="x" data-pattern="tide-wipe">'), '<section class="x">');
});

test('pattern gallery: demos inlined with their CSS, JS and assets; the export parses', () => {
  const html = inlineDemo(join(LIB, 'tide-wipe'));
  assert.doesNotMatch(html, /href=["']\.\/pattern\.css/);
  assert.doesNotMatch(html, /src=["']\.\/pattern\.js/);
  assert.doesNotMatch(html, /["']assets\/harbour\.png/);
  assert.match(html, /data:image\/png;base64,/);
  assert.match(html, /gsap@3\.15\.1/, 'pinned CDN libraries stay links');
  const data = galleryData({ dir: LIB, id: 'test' });
  assert.equal(data.patterns.length, 1);
  assert.equal(data.patterns[0].useWhen.length > 0, true);
  const page = galleryHtml(data);
  assert.ok(!page.includes('/*__DATA__*/null'));
  assert.doesNotMatch(page.slice(page.indexOf('const DATA = '), page.indexOf('\nconst STORE')), /<\/script/i, 'no early </script> inside the data');
  const v = parseGalleryExport('# Pattern gallery verdicts · test\nscale: 7\n\n## tide-wipe\nscore: 5\nverdict: keep\ncomment: Lovely / tighten the wipe\n\n## other\nscore: 9\nverdict: maybe\ncomment:\n');
  assert.deepEqual(v['tide-wipe'], { score: 5, verdict: 'keep', comment: 'Lovely / tighten the wipe' });
  assert.deepEqual(v.other, { score: 7, verdict: '', comment: '' });
  const out = join(mkdtempSync(join(tmpdir(), 'gallery-')), 'g.html');
  const b = spawnSync(process.execPath, [join(root, 'evals/pattern-gallery.mjs'), 'build', '--dir', LIB, '--out', out], { encoding: 'utf8' });
  assert.equal(b.status, 0, b.stderr);
  assert.ok(existsSync(out));
  const exp = join(dirname(out), 'v.md');
  writeFileSync(exp, '# Pattern gallery verdicts\nscale: 7\n\n## tide-wipe\nscore: 3\nverdict: drop\ncomment: x\n');
  assert.match(spawnSync(process.execPath, [join(root, 'evals/pattern-gallery.mjs'), 'read', exp], { encoding: 'utf8' }).stdout, /drop: tide-wipe/);
});

test('pattern gallery in Chrome: light and dark load lazily at full size, three sizes, score and keep/drop export', { skip: findChrome(process.env) ? false : 'Chrome not installed', timeout: 60000 }, async () => {
  const file = join(mkdtempSync(join(tmpdir(), 'gallery-')), 'g.html');
  writeFileSync(file, galleryHtml(galleryData({ dir: LIB, id: 'test' })));
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await page.goto(pathToFileURL(file).href);
    const ev = (js) => page.eval(`(() => { ${js} })()`);
    const key = (k) => ev(`dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)} })); return true;`);
    const until = async (js, ms = 5000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(`try { ${js} } catch (e) { return false; }`)) return true; await new Promise((r) => setTimeout(r, 100)); } return false; };
    assert.equal(await ev("return document.querySelector('.brand').textContent"), 'Tide wipe');
    assert.ok(await until("const f = document.querySelector('.pane.light iframe'); return f.contentDocument && f.contentDocument.documentElement.dataset.theme === 'light' && !!f.contentDocument.querySelector('h1')"), 'the light demo loads with data-theme=light');
    assert.equal(await ev("return document.querySelector('.pane.dark iframe').getAttribute('srcdoc') || ''"), '', 'the hidden dark demo is not loaded yet');
    await key(' ');
    assert.ok(await until("const f = document.querySelector('.pane.dark iframe'); return f.contentDocument && f.contentDocument.documentElement.dataset.theme === 'dark'"), 'the dark demo loads when shown, with data-theme=dark');
    assert.ok(await ev("return document.querySelector('.pane.dark iframe').clientWidth > 500"), 'loaded at full size');
    await key('s');
    assert.equal(await ev("return [...document.querySelectorAll('.pane')].filter((p) => !p.hidden).length"), 2);
    for (const [label, w] of [['Desktop 1440', 1440], ['Laptop 1024', 1024], ['Phone 390', 390]]) {
      await ev(`[...document.querySelectorAll('#devSeg button')].find((b) => b.textContent === ${JSON.stringify(label)}).click(); return true;`);
      assert.equal(await ev("return parseInt(document.querySelector('.pane:not([hidden]) .dev').style.width)"), w);
    }
    await key('5'); await key('k');
    await ev("const t = document.querySelector('#side textarea'); t.value = 'Good\\nbut slow'; t.dispatchEvent(new Event('input')); return true;");
    const out = await ev('return exportText()');
    assert.deepEqual(parseGalleryExport(out)['tide-wipe'], { score: 5, verdict: 'keep', comment: 'Good / but slow' });
    assert.match(out, /^scale: 7$/m);
    assert.equal(await ev("return JSON.parse(localStorage.getItem('apollo-pattern-gallery-test'))['tide-wipe'].verdict"), 'keep', 'autosaved');
    assert.ok(await ev("return document.querySelector('.tab').classList.contains('keep')"));
  } finally { await browser.close(); }
});

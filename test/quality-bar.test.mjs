// The quality bar: reference library, profile override, bar compare, contract Bar section, bar critic and craft
// loop wiring (caps unchanged, Tweak untouched), imagery and email references, the Fix lane's unfinished-page note.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, mkdtempSync, mkdirSync, writeFileSync, cpSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { createServer } from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { BAR_TYPES, FIELDS, readBar, resolveType, barFor, profileRefs, listBar, readTop, topFor, barFiles } from '../scripts/lib/bar.mjs';
import { ARTIFACTS } from '../evals/creative/axes.mjs';
import { loadRules } from '../scripts/lib/slop/lint.mjs';
import { findChrome } from '../scripts/lib/cdp.mjs';
import { startBoard } from '../board/server.mjs';
import { initProfile } from '../scripts/lib/profile-tools.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, '..');
const REF = join(ROOT, 'skills/director/references');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const lane = (l) => read(`skills/director/references/lanes/${l}.md`);
const cli = (args, env = {}) => spawnSync(process.execPath, [join(ROOT, 'scripts/cli.mjs'), ...args], { encoding: 'utf8', env: { ...process.env, ...env } });
const skip = findChrome() ? false : 'Chrome not found';

test('the library has every artifact type, 3-6 references each, each with a public URL and all eight lines', () => {
  assert.equal(BAR_TYPES.length, 12);
  for (const t of BAR_TYPES) {
    const b = readBar(t);
    assert.ok(b, `bar/${t}.md exists`);
    assert.ok(b.title && b.intro.length > 120, `${t}: title and intro`);
    assert.ok(b.weak.length > 40, `${t}: "Weak versions do" line`);
    assert.ok(b.refs.length >= 3 && b.refs.length <= 6, `${t}: ${b.refs.length} references`);
    for (const r of b.refs) {
      assert.match(r.url, /^https:\/\/[^\s]+$/, `${t} / ${r.name}: URL`);
      for (const f of FIELDS) assert.ok(r.fields[f] && r.fields[f].length >= 4, `${t} / ${r.name}: ${f}`);
    }
    assert.equal(new Set(b.refs.map((r) => r.url)).size, b.refs.length, `${t}: no duplicate URLs`);
  }
});

test('the library stores URLs and analysis only: no images or assets in the bar folder', () => {
  const files = readdirSync(join(REF, 'bar'));
  assert.deepEqual(files.filter((f) => !f.endsWith('.md')), []);
  for (const f of files) assert.doesNotMatch(readFileSync(join(REF, 'bar', f), 'utf8'), /!\[[^\]]*\]\(/, `${f} embeds no images`);
});

test('the bar README lists every type, and every creative-eval artifact resolves to a type', () => {
  const readme = readFileSync(join(REF, 'bar/README.md'), 'utf8');
  for (const t of BAR_TYPES) assert.match(readme, new RegExp(`\\[${t}\\.md\\]\\(${t}\\.md\\)`), t);
  for (const a of ARTIFACTS) assert.ok(resolveType(a.id), `${a.id} has a nearest type`);
  assert.equal(resolveType('Landing'), 'landing');
  assert.equal(resolveType('app-home'), 'dashboard');
  assert.equal(resolveType('micro-interaction'), 'opening');
  assert.equal(resolveType('nonsense'), null);
});

function profileFixture() {
  const root = mkdtempSync(join(tmpdir(), 'apollo-bar-root-'));
  const project = mkdtempSync(join(tmpdir(), 'apollo-bar-proj-'));
  mkdirSync(join(root, 'personal'), { recursive: true });
  mkdirSync(join(root, 'brands/acme'), { recursive: true });
  mkdirSync(join(project, '.design'), { recursive: true });
  writeFileSync(join(project, '.design/project.md'), '---\nbrands: [acme]\n---\n');
  const line = (o) => `${JSON.stringify(o)}\n`;
  writeFileSync(join(root, 'personal/refs.jsonl'), [
    line({ src: 'https://example.org/personal-love', title: 'Personal love', type: 'portfolio', love: true, why: 'big images' }),
    line({ src: 'https://example.org/personal-low', title: 'Personal low', type: 'portfolio', love: false, score: 2 }),
    line({ src: 'https://example.org/personal-other', title: 'Other type', type: 'email', score: 5 }),
    line({ src: 'https://example.org/untyped', title: 'Untyped', love: true }),
    'not json\n',
  ].join(''));
  writeFileSync(join(root, 'brands/acme/refs.jsonl'), line({ src: 'https://example.org/brand', title: 'Brand pick', types: ['studio'], score: 4 }));
  const firstBase = readBar('portfolio').refs[0];
  writeFileSync(join(project, '.design/refs.jsonl'), [
    line({ src: 'https://example.org/project', title: 'Project pick', type: 'portfolio', score: 5, borrow: 'margin captions' }),
    line({ src: firstBase.url, title: 'Same as base', type: 'portfolio', love: true }),
  ].join(''));
  return { root, project, firstBase };
}

test('your liked references for a type come first (project, brand, personal), then the library', () => {
  const { root, project, firstBase } = profileFixture();
  const own = profileRefs('portfolio', { projectDir: project, root });
  assert.deepEqual(own.map((r) => [r.layer, r.url]), [
    ['project', 'https://example.org/project'], ['project', firstBase.url], ['brand:acme', 'https://example.org/brand'], ['personal', 'https://example.org/personal-love'],
  ]);
  const bar = barFor('portfolio', { projectDir: project, root });
  const urls = bar.refs.map((r) => r.url).filter(Boolean);
  assert.equal(new Set(urls).size, urls.length, 'a URL listed in an earlier layer is not repeated');
  assert.ok(!bar.refs.some((r) => r.layer === 'base' && r.url === firstBase.url), 'the base copy of a profile URL is dropped');
  const layers = bar.refs.map((r) => (r.layer === 'top' || r.layer === 'base' ? r.layer : 'own'));
  assert.deepEqual(layers, [...layers].sort((a, b) => ['own', 'top', 'base'].indexOf(a) - ['own', 'top', 'base'].indexOf(b)), 'own, then top tier, then base');
  assert.ok(layers.includes('top') && layers.includes('base'));
  const empty = barFor('portfolio', { root: mkdtempSync(join(tmpdir(), 'apollo-empty-')) });
  assert.equal(empty.refs[0].layer, 'top', 'no profile: top tier first, then the library');
  assert.equal(barFor('dashboard', { root: mkdtempSync(join(tmpdir(), 'apollo-empty-')) }).refs[0].layer, 'base', 'a type without top-tier entries starts with the library');
});

test('cli: bar --list, bar <type> with the profile layer, aliases, bad input exits 2', () => {
  const list = cli(['bar', '--list']);
  assert.equal(list.status, 0, list.stderr);
  for (const t of BAR_TYPES) assert.match(list.stdout, new RegExp(`^${t}\\s`, 'm'));
  const { root, project } = profileFixture();
  const env = { APOLLO_PROFILES_DIR: root };
  const r = cli(['bar', 'studio', '--project', project], env);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /nearest type for "studio"/);
  assert.ok(r.stdout.indexOf('Project pick') < r.stdout.indexOf(readBar('portfolio').refs[1].name), 'profile first');
  assert.match(r.stdout, /\[project, 5\/5\]/);
  const j = JSON.parse(cli(['bar', 'portfolio', '--project', project, '--json'], env).stdout);
  assert.equal(j.refs[0].url, 'https://example.org/project');
  assert.equal(cli(['bar', 'nonsense']).status, 2);
  assert.equal(cli(['bar', 'compare', 'x.html']).status, 2, 'compare needs --refs');
  assert.equal(cli(['bar', 'compare', 'missing.html', '--refs', 'https://example.org/']).status, 2, 'missing build is not run');
  assert.equal(cli(['bar', 'compare', 'x.html', '--refs', 'NotARef', '--type', 'landing']).status, 2, 'unknown reference name');
});

test('board refs decks save the artifact type with each rated reference', async () => {
  const deckDir = mkdtempSync(join(tmpdir(), 'apollo-bar-deck-'));
  cpSync(join(here, 'fixtures/board'), deckDir, { recursive: true });
  const deck = join(deckDir, 'deck.json');
  writeFileSync(deck, JSON.stringify({ ...JSON.parse(readFileSync(deck, 'utf8')), kind: 'refs', layer: 'personal', type: 'portfolio' }));
  const root = mkdtempSync(join(tmpdir(), 'apollo-bar-root-'));
  initProfile({ root, kind: 'personal' });
  const b = await startBoard(deck, { root });
  try {
    await fetch(new URL('/rate', b.url), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cardId: 'a', love: true, score: 5 }) });
    const [ref] = readFileSync(join(root, 'personal/refs.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    assert.equal(ref.type, 'portfolio');
    assert.equal(profileRefs('portfolio', { root })[0].url, ref.src);
  } finally { await b.close(); }
});

test('bar compare shoots the build and the references side by side into .apollo, noting a reference that fails', { skip, timeout: 120000 }, async () => {
  const page = (title, bg) => `<!doctype html><title>${title}</title><body style="margin:0;font:20px system-ui;background:${bg}"><h1 style="font-size:96px;margin:80px">${title}</h1><div style="height:1600px"></div></body>`;
  const server = createServer((req, res) => {
    if (req.url === '/ref-a') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(page('Ref A', '#eef')); }
    else { res.writeHead(404); res.end('no'); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const dir = mkdtempSync(join(tmpdir(), 'apollo-bar-cmp-'));
  const build = join(dir, 'build.html');
  writeFileSync(build, page('Build', '#fff'));
  try {
    const out = join(dir, '.apollo/bar/r1');
    const r = await new Promise((res) => {
      const p = spawn(process.execPath, [join(ROOT, 'scripts/cli.mjs'), 'bar', 'compare', build, '--refs', `${base}/ref-a,http://127.0.0.1:1/gone`, '--out', out, '--json']);
      let stdout = ''; let stderr = '';
      p.stdout.on('data', (d) => { stdout += d; }); p.stderr.on('data', (d) => { stderr += d; });
      p.on('close', (status) => res({ status, stdout, stderr }));
    });
    assert.equal(r.status, 0, r.stderr);
    const j = JSON.parse(readFileSync(join(out, 'bar.json'), 'utf8'));
    for (const f of [j.sheet, j.build.page, j.build.fold, j.refs[0].page]) assert.ok(existsSync(f), f);
    assert.equal(j.refs[0].title, 'Ref A');
    assert.ok(j.refs[1].error, 'the unreachable reference is noted');
    assert.ok(j.build.height >= 900 && j.build.height <= 2700, 'page shot capped');
    const png = readFileSync(j.sheet);
    assert.equal(png.readUInt32BE(16), 1800, 'side-by-side sheet is 1800 wide');
  } finally { server.closeAllConnections?.(); server.close(); }
});

test('the contract template has a Bar section: references, moves to borrow, the ownable move', () => {
  const c = readFileSync(join(REF, 'contract.md'), 'utf8');
  const bar = c.match(/### Bar\n([\s\S]*?)\n### /);
  assert.ok(bar, 'Bar section in the template');
  assert.match(bar[1], /References:.*https:\/\//);
  assert.equal((bar[1].match(/Borrow from/g) || []).length, 2);
  assert.match(bar[1], /Ownable move:/);
  assert.match(c, /Bar section is written before the build/);
});

test('gates: a separate bar check and craft loop section; caps and the Rigor table unchanged', () => {
  const g = readFileSync(join(REF, 'gates.md'), 'utf8');
  const rigor = g.match(/## Rigor by lane[\s\S]*?\n## /)[0];
  for (const row of [
    /^\| Tweak \|[^\n]*\| none \| 1 \|$/m, /^\| Fix \|[^\n]*\| 2 \|$/m, /^\| Refine \|[^\n]*\| 2 \|$/m, /^\| New \|[^\n]*\| 2 \|$/m,
    /^\| Explore \|[^\n]*\| none[^|]*\| 1 \|$/m, /^\| Replicate \|[^\n]*\| 2 \|$/m, /^\| Review \|[^\n]*\| none \|$/m,
  ]) assert.match(rigor, row);
  assert.doesNotMatch(rigor, /\bbar\b|craft/i, 'the Rigor table itself is untouched');
  const sec = g.match(/## Bar check and craft loop\n([\s\S]*?)\n## /)[1];
  assert.match(sec, /cli\.mjs bar compare/);
  assert.match(sec, /separate from fix loops/);
  assert.match(sec, /second craft loop only when the remaining gap is concrete/, 'round 5: a second loop for a concrete gap');
  assert.match(sec, /there is no third/);
  assert.match(sec, /^\| New \|[^\n]*\| 2 \(the second for a concrete gap\) \|$/m);
  assert.match(sec, /^\| Refine \|[^\n]*\| 2 \(the second for a concrete gap\) \|$/m);
  assert.match(sec, /^\| Explore \|[^\n]*\| 1 \|$/m);
  assert.match(sec, /^\| Review \|[^\n]*\| none \|$/m);
  assert.match(sec, /^\| Tweak, Replicate \| none \| none \|$/m);
  assert.match(sec, /^\| Fix \| only when the start page was below the bar and was lifted \| 1 \|$/m, 'round 4: a Fix that lifts a weak page gets the bar check');
  assert.match(sec, /caps in the table above unchanged/);
});

test('lanes: bar check and craft loop in New, Refine, Explore; Review reports only; Fix only on a weak start page; Tweak, Replicate untouched', () => {
  for (const l of ['new', 'refine', 'explore']) {
    assert.match(lane(l), /critic-bar/, l);
    assert.match(lane(l), /craft loop/, l);
    assert.match(lane(l), /cli\.mjs bar /, l);
  }
  assert.match(lane('review'), /critic-bar/);
  assert.match(lane('review'), /no craft loop in Review/);
  for (const l of ['tweak', 'replicate']) assert.doesNotMatch(lane(l), /critic-bar|craft loop|cli\.mjs bar|bar check/i, l);
  assert.match(lane('fix'), /below the bar[\s\S]*\*\*bar check\*\*/, 'Fix: bar check only after lifting a weak page');
  assert.doesNotMatch(lane('tweak'), /\bbar\b/i, 'Tweak stays lean');
});

test('the bar critic is read-only, runs bar compare, and returns one gap plus a craft brief', () => {
  const a = read('agents/critic-bar.md');
  assert.match(a, /^tools: Read, Bash, Glob, Grep$/m);
  assert.match(a, /cli\.mjs bar compare/);
  assert.match(a, /\.apollo\/bar\//);
  assert.match(a, /Would a top studio ship this next to these\?/);
  assert.match(a, /single biggest visual gap/);
  assert.match(a, /craft brief/);
  assert.match(a, /composition, type (and|or) imagery/i);
});

test('specialists aim at the bar before building; SKILL.md briefs it and keeps the hand-over honest', () => {
  for (const f of ['agents/screens.md', 'agents/motion.md']) {
    const t = read(f);
    assert.match(t, /\*\*Aim at the bar\*\*/, f);
    assert.match(t, /cli\.mjs bar /, f);
    assert.match(t, /contract's \*\*Bar\*\* section/, f);
    assert.match(t, /ownable/, f);
  }
  const s = read('skills/director/SKILL.md');
  assert.match(s, /critic-bar/);
  assert.match(s, /references\/bar\/README\.md/);
  assert.match(s, /craft loop/);
  assert.match(s, /\*\*Bar:\*\*/);
  assert.ok(s.split('\n').length < 260);
});

test('imagery: the person\'s assets first, then licensed stock with credit, then art-directed generated; no clip-art bias', () => {
  const t = readFileSync(join(REF, 'imagery.md'), 'utf8');
  for (const s of ['own assets', 'Unsplash', 'Pexels', 'images.unsplash.com', 'Credit', 'Generated or abstract', 'Art direction', 'Cropping', 'Treatment', 'clichés', 'No clip-art']) assert.ok(t.includes(s), s);
  assert.ok(t.indexOf('own assets') < t.indexOf('Unsplash') && t.indexOf('Unsplash') < t.indexOf('Generated or abstract'), 'the order');
  assert.doesNotMatch(read('skills/screens/reference/new-work.md'), /author illustrative material/);
  assert.match(read('skills/screens/reference/new-work.md'), /imagery\.md/);
  assert.match(read('skills/screens/CHANGES.md'), /imagery order/);
  assert.ok(loadRules().some((r) => r.id === 'clip-art-illustration' && r.detect === 'critic'));
  assert.match(readFileSync(join(REF, 'dials.md'), 'utf8'), /never generic clip-art/);
  for (const f of ['base-taste.md', 'upstream.md', 'lanes/new.md']) assert.match(readFileSync(join(REF, f), 'utf8'), /imagery\.md/, f);
  assert.match(read('agents/screens.md'), /imagery\.md/);
});

test('email craft reference covers the build rules and is wired in when the artifact is an email', () => {
  const t = readFileSync(join(REF, 'email.md'), 'utf8');
  for (const s of ['Tables for layout', 'Inline CSS', '600px', 'Bulletproof buttons', 'Dark mode', 'Images-off', 'Outlook', 'VML', 'preheader', 'What great brand emails do visually']) assert.ok(t.includes(s), s);
  assert.match(lane('new'), /\*\*Email:\*\*[^\n]*email\.md/);
  assert.match(lane('refine'), /\*\*Email:\*\*[^\n]*email\.md/);
  assert.match(read('agents/screens.md'), /email\.md/);
  assert.match(read('skills/director/SKILL.md'), /references\/email\.md/);
});

test('Fix lane checks the start page: a page below the bar is lifted in the same pass (round 4 replaced "don\'t widen the fix")', () => {
  const f = lane('fix');
  assert.match(f, /Start-page check/);
  assert.match(f, /placeholder/);
  assert.match(f, /cli\.mjs change <before> <after> --weak/);
  assert.doesNotMatch(f, /Don't widen the fix|Don't redesign while fixing/);
});

test('every bar listing resolves', () => {
  assert.ok(listBar().every((t) => t.refs.length >= 3));
});

// The top tier: the reference person's best-in-class set, above every type file.
const TOP = () => readTop();

test('top tier: site entries have a URL, types, what they are the bar for and all eight lines; posters are words only', () => {
  const t = TOP();
  assert.ok(t, 'bar/top.md exists');
  assert.ok(t.intro.length > 200 && t.weak.length > 80);
  const by = Object.fromEntries(t.refs.map((r) => [r.name, r]));
  const sites = { 'Atlas Motion': 'https://atlasmotion.com/', Oryzo: 'https://oryzo.ai/', Lusion: 'https://lusion.co/', Igloo: 'https://www.igloo.inc/', 'Rauno Freiberg': 'https://rauno.me/', 'DGVS · Gegen das Vergessen': 'https://dgvs-gegen-das-vergessen.de/', 'Shopify Editions': 'https://www.shopify.com/editions' };
  for (const [name, url] of Object.entries(sites)) {
    assert.ok(by[name], name);
    assert.equal(by[name].url, url, `${name}: URL`);
  }
  for (const r of t.refs) {
    assert.ok(r.types.length >= 1, `${r.name}: Types`);
    assert.ok(r.barFor.length > 10, `${r.name}: Bar for`);
    for (const f of FIELDS) assert.ok(r.fields[f] && r.fields[f].length >= 4, `${r.name}: ${f}`);
    if (!r.url) assert.match(r.fields.Source || '', /described in words/, `${r.name}: a word-only entry says so`);
  }
  const wordOnly = t.refs.filter((r) => !r.url);
  const posters = wordOnly.filter((r) => r.types.includes('poster'));
  assert.equal(posters.length, 3, 'three word-only posters');
  const painted = wordOnly.filter((r) => !r.types.includes('poster'));
  assert.deepEqual(painted.map((r) => r.name), ['Painted world · finance landing screen'], 'the painted screen is the one other word-only entry');
  assert.equal(painted[0].fields.Ground, 'mid');
  assert.ok(posters.every((r) => r.types.includes('poster')));
  assert.ok(posters.some((r) => /naive/i.test(r.name)) && posters.some((r) => /hyperbloom/i.test(r.name)));
  assert.match(by['Shopify Editions'].barFor, /single feature/i, 'Shopify Editions is a single section pattern');
  assert.match(by['Shopify Editions'].fields.Borrow, /one section only/);
  assert.match(by['DGVS · Gegen das Vergessen'].barFor, /pen line over a photograph/);
  assert.match(by.Oryzo.barFor, /motion craft/);
  assert.match(by['Atlas Motion'].barFor, /site craft/);
  assert.ok(by.Lusion.types.includes('opening') && by.Igloo.types.includes('opening'), '3D tier raises openings');
  assert.ok(by['Rauno Freiberg'].types.includes('editorial'), 'Rauno raises writing pages');
  assert.match(t.reserved, /blog and website/, 'a reserved slot for the reference person\'s own blog and site');
});

test('top tier: the four 6 anchors are entries with live URLs and are named in the judge, critic-bar and calibration', () => {
  const by = Object.fromEntries(TOP().refs.map((r) => [r.name, r]));
  const anchors = { 'Nika Stern': 'https://nikastern.framer.media/?active-discipline=image-making', Mondragon: 'https://mondragon4.framer.website/', Foldfolio: 'https://foldfolio.framer.website/', 'Motion Sites · "shadow 3D"': 'https://motionsites.ai/?prompt=shadow-3d' };
  for (const [name, url] of Object.entries(anchors)) {
    assert.ok(by[name], name);
    assert.equal(by[name].url, url, `${name}: URL`);
    assert.match(by[name].fields.Borrow, /\bnot\b|\bonly\b/i, `${name}: says what not to borrow`);
  }
  assert.ok(by['Nika Stern'].types.includes('portfolio') && /scroll craft/.test(by['Nika Stern'].barFor), 'Nika Stern is the scroll bar for portfolios');
  const read = (f) => readFileSync(join(ROOT, f), 'utf8');
  for (const f of ['agents/judge.md', 'agents/critic-bar.md', 'skills/director/references/bar/calibration.md', 'skills/director/references/base-taste.md']) {
    for (const n of ['Nika Stern', 'Mondragon', 'Foldfolio', 'Motion Sites']) assert.ok(read(f).includes(n), `${f}: ${n}`);
  }
  assert.match(read('agents/judge.md'), /6 anchors/);
  assert.match(read('agents/critic-bar.md'), /6 anchors/);
});

test('top tier: Messenger is listed only as not a target; no images; top.md is not a type file', () => {
  const md = readFileSync(join(REF, 'bar/top.md'), 'utf8');
  assert.match(md, /^\*\*Not a target:\*\* Messenger/m);
  assert.ok(!readTop().refs.some((r) => /messenger/i.test(r.name + r.url)), 'Messenger is not an entry');
  assert.doesNotMatch(md, /!\[|\.(png|jpe?g|webp)\b/i, 'no screenshots referenced or embedded');
  assert.ok(!barFiles().includes('top.md'));
  for (const t of ['landing', 'portfolio', 'opening', 'poster', 'product', 'editorial']) assert.ok(topFor(t).length >= 1, `${t} has top-tier entries`);
  for (const t of ['dashboard', 'settings', 'pricing', 'email', 'dataviz', 'deck']) assert.equal(topFor(t).length, 0, `${t} has none yet`);
  assert.equal(resolveType('3d'), 'opening');
  assert.equal(resolveType('webgl'), 'opening');
});

test('cli: bar lists the top tier first and refuses to compare a word-only entry', () => {
  const root = mkdtempSync(join(tmpdir(), 'apollo-empty-'));
  const list = cli(['bar', '--list'], { APOLLO_PROFILES_DIR: root });
  assert.match(list.stdout, /^landing\s+top: Atlas Motion/m);
  assert.match(list.stdout, /^portfolio\s+top: [^;]*Rauno Freiberg[^;]*;(?![^\n]*Rauno)/m, 'a base entry the top tier lists is not repeated');
  const p = cli(['bar', 'poster', '--project', root], { APOLLO_PROFILES_DIR: root });
  assert.equal(p.status, 0, p.stderr);
  assert.ok(p.stdout.indexOf('[top tier]') < p.stdout.indexOf('Müller-Brockmann'), 'top tier before the library');
  assert.match(p.stdout, /described in words; no public page/);
  assert.match(p.stdout, /bar\/top\.md/);
  const c = cli(['bar', 'compare', 'x.html', '--refs', 'Hyperbloom · "Conscious Single Night" poster', '--type', 'poster', '--project', root], { APOLLO_PROFILES_DIR: root });
  assert.equal(c.status, 2);
  assert.match(c.stderr, /described in words only/);
  assert.equal(cli(['bar', 'compare', 'x.html', '--refs', 'https://example.org/', '--settle', 'soon']).status, 2, '--settle takes milliseconds');
});

test('base taste: expressive seeds from the top tier, reconciled with the colour, imagery and blur rules', () => {
  const t = readFileSync(join(REF, 'base-taste.md'), 'utf8');
  assert.match(t, /bar\/top\.md/);
  assert.match(t, /## 8\. Expressive styles/);
  for (const [n, re] of [[34, /Naive design: raw marks, strict type/], [35, /Hyperbloom: soft field, hard type/], [36, /Atlas Motion level/], [37, /Lusion or Igloo level/], [38, /Oryzo level/], [39, /Pen line over photo/], [40, /Writing pages are set, not decorated/]]) {
    assert.match(t, new RegExp(`^${n}\\. \\*\\*[^*\\n]*${re.source}`, 'm'), `rule ${n}`);
  }
  assert.match(t, /hyperbloom field, rule 35, is a picture/i, 'rule 9 (no washes) makes room for hyperbloom');
  assert.match(t, /naive marks drawn as the piece's own art direction, rule 34, are not stand-ins/, 'rule 15 makes room for naive design');
  assert.match(t, /blur-motion/, 'hyperbloom keeps blur out of motion');
  assert.match(t, /single section/, 'Shopify shelf is one section');
  assert.ok(t.indexOf('## 7.') < t.indexOf('## 8.'), 'sections in order');
  const slop = readFileSync(join(REF, 'slop-list.md'), 'utf8');
  assert.match(slop, /Deliberate naive design is not clip-art/);
  assert.match(slop, /Blur only as a static material/);
  const img = readFileSync(join(REF, 'imagery.md'), 'utf8');
  for (const s of ['Expressive treatments', 'Pen line over photo', 'Naive marks', 'Hyperbloom field', 'Products as objects', 'single section']) assert.ok(img.includes(s), s);
});

test('scouting sources and the text match cut are in the method', () => {
  for (const f of ['lanes/new.md', 'upstream.md']) {
    const t = readFileSync(join(REF, f), 'utf8');
    assert.match(t, /ShotDeck/, `${f}: ShotDeck`);
    assert.match(t, /Cosmos/, `${f}: Cosmos`);
  }
  const m = readFileSync(join(REF, 'motion-standard.md'), 'utf8');
  assert.match(m, /\*\*Text match cut:\*\*/, 'in Openings');
  assert.match(m, /^- A text match cut/m, 'in the wins list');
});

test('bar critic and eval judging compare against the top tier', () => {
  const c = read('agents/critic-bar.md');
  for (const s of ['bar/top.md', 'top tier', 'Atlas Motion', 'Oryzo', 'Lusion', 'Igloo', 'Rauno Freiberg', '--settle']) assert.ok(c.includes(s), s);
  assert.match(read('skills/director/references/gates.md'), /one top-tier reference/);
  assert.match(read('evals/lib/sheets.mjs'), /bar\/top\.md/);
  assert.match(read('evals/README.md'), /top of the bar/);
  assert.match(read('skills/director/references/bar/README.md'), /\*\*Top tier\.\*\* \[top\.md\]/);
});

test('the package ships no image files outside the test fixtures', () => {
  const g = spawnSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' });
  if (g.status !== 0) return;
  // Pattern demos may ship public-domain/CC0 assets, each credited by file name in its README's Credits.
  const credited = (f) => {
    const m = /^skills\/screens\/patterns\/([^/]+)\/assets\/([^/]+)$/.exec(f);
    if (!m) return false;
    const readme = existsSync(join(ROOT, 'skills/screens/patterns', m[1], 'README.md')) ? readFileSync(join(ROOT, 'skills/screens/patterns', m[1], 'README.md'), 'utf8') : '';
    const credits = readme.split(/^##\s+Credits/m)[1] || '';
    return credits.includes(m[2]);
  };
  const imgs = g.stdout.split('\n').filter((f) => /\.(png|jpe?g|gif|webp|heic|avif|bmp|tiff?)$/i.test(f) && !f.startsWith('test/fixtures/') && !credited(f));
  assert.deepEqual(imgs, []);
});

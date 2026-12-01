import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { statements, lcsLength, compareVersions, judgeLift, MIN_LIFT } from '../scripts/lib/change.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const cli = (...a) => spawnSync(process.execPath, [join(here, '../scripts/cli.mjs'), ...a], { encoding: 'utf8' });
const tmp = () => mkdtempSync(join(tmpdir(), 'apollo-change-'));

const PAGE = (extra = '') => `<!doctype html><html><head><style>body{margin:0;font:16px system-ui;color:#222}.card{padding:12px;border:1px solid #ddd}h1{font-size:24px}</style></head>
<body><h1>Home</h1>${Array.from({ length: 30 }, (_, i) => `<div class="card"><h2>Item ${i}</h2><p>Detail ${i}</p></div>`).join('\n')}${extra}</body></html>`;

test('statements split CSS, tags and lines; minified and pretty count alike', () => {
  const min = statements('<style>a{color:red;margin:0}</style><p>Hi</p>');
  const pretty = statements('<style>\n  a {\n    color: red;\n    margin: 0\n  }\n</style>\n<p>Hi</p>');
  assert.deepEqual(min.filter((s) => s !== 'a'), pretty.filter((s) => s !== 'a'));
  assert.equal(lcsLength(['a', 'b', 'c', 'd'], ['a', 'c', 'd', 'e']), 3);
  assert.equal(lcsLength([], ['a']), 0);
});

test('a patch on a weak page fails the lift; a rebuild passes; not weak never fails', () => {
  const d = tmp();
  writeFileSync(join(d, 'before.html'), PAGE());
  writeFileSync(join(d, 'patch.html'), PAGE('<p class="fixed">Fixed the overflow</p>').replace('padding:12px', 'padding:12px;min-width:0'));
  writeFileSync(join(d, 'rebuild.html'), `<!doctype html><html><head><style>:root{--ink:#1d1d1f}body{margin:0;font:17px/1.5 Inter,sans-serif;color:var(--ink)}.hero{height:70vh;background:url(x.jpg) center/cover}h1{font-size:88px;letter-spacing:-.03em}</style></head><body><section class="hero"><h1>Good morning, Ana</h1></section><main>${Array.from({ length: 4 }, (_, i) => `<section><h2>Group ${i}</h2><ul><li>Real value ${i}</li><li>Second value ${i}</li></ul></section>`).join('')}</main><nav class="tabs"><a href="#">Home</a><a href="#">Fridge</a><a href="#">Lists</a></nav></body></html>`);
  const patch = compareVersions(join(d, 'before.html'), join(d, 'patch.html'));
  assert.ok(patch.share < MIN_LIFT, String(patch.share));
  assert.deepEqual(judgeLift(patch, { weak: true }).map((f) => f.rule), ['minimal-diff']);
  assert.deepEqual(judgeLift(patch, { weak: false }), []);
  const rebuild = compareVersions(join(d, 'before.html'), join(d, 'rebuild.html'));
  assert.ok(rebuild.share >= MIN_LIFT, String(rebuild.share));
  assert.deepEqual(judgeLift(rebuild, { weak: true }), []);
});

test('folders compare file by file', () => {
  const d = tmp();
  for (const side of ['a', 'b']) mkdirSync(join(d, side));
  writeFileSync(join(d, 'a', 'index.html'), PAGE());
  writeFileSync(join(d, 'a', 'app.css'), 'body{margin:0}\n.x{color:red}');
  writeFileSync(join(d, 'b', 'index.html'), PAGE());
  writeFileSync(join(d, 'b', 'app.css'), 'body{margin:0}\n.x{color:red}');
  const r = compareVersions(join(d, 'a'), join(d, 'b'));
  assert.equal(r.files, 2);
  assert.equal(r.share, 0);
});

test('cli change: exit 1 on a minimal diff with --weak, 0 without, 2 on bad input', () => {
  const d = tmp();
  writeFileSync(join(d, 'before.html'), PAGE());
  writeFileSync(join(d, 'after.html'), PAGE('<p>one more line</p>'));
  const weak = cli('change', join(d, 'before.html'), join(d, 'after.html'), '--weak');
  assert.equal(weak.status, 1);
  assert.match(weak.stdout, /FAIL minimal-diff/);
  assert.equal(cli('change', join(d, 'before.html'), join(d, 'after.html')).status, 0);
  assert.equal(cli('change', join(d, 'before.html')).status, 2);
  assert.equal(cli('change', join(d, 'before.html'), join(d, 'missing.html'), '--weak').status, 2);
  assert.equal(cli('change', join(d, 'before.html'), join(d, 'after.html'), '--min', '7').status, 2);
});

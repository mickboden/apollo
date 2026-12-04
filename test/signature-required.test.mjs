// Round 7 coordinator decision: data-signature is required by the build contract, so the signature
// check always runs. In round 6 a build could leave the mark off and `cli.mjs signature` quietly
// exited 2 ("not run"), so a timid or missing ownable move was never measured.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { findChrome } from '../scripts/lib/cdp.mjs';
import { missingMark } from '../scripts/lib/signature.mjs';
import { REQUIRED_GATES, startProgress, addProgress, verifyProgress } from '../scripts/lib/progress.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const skipChrome = findChrome(process.env) ? false : 'Chrome not installed';
const cliRun = (...a) => spawnSync(process.execPath, [join(here, '../scripts/cli.mjs'), ...a], { encoding: 'utf8' });
const FX = join(here, 'fixtures/round7');
const doc = (p) => readFileSync(join(here, '..', p), 'utf8');

test('signature is a required gate in New, Refine and Explore, and only there', () => {
  for (const lane of ['New', 'Refine', 'Explore']) assert.ok(REQUIRED_GATES[lane].includes('signature'), lane);
  for (const lane of ['Fix', 'Tweak', 'Replicate', 'Review']) assert.ok(!REQUIRED_GATES[lane].includes('signature'), lane);
});

test('progress verify: a New build with every other gate passed still lacks the signature result', () => {
  const dir = mkdtempSync(join(tmpdir(), 'apollo-sig-'));
  try {
    startProgress(dir, { lane: 'New', request: 'a page' });
    addProgress(dir, { phase: 'gates', gates: ['lint=passed', 'render=passed', 'first-screen=passed', 'density=passed', 'finish=passed', 'mount=passed', 'self-judge=score 4', 'bar=passed (score 6)'] });
    const f = verifyProgress(dir);
    assert.deepEqual(f.map((x) => x.rule), ['gate-missing']);
    assert.match(f[0].detail, /^signature /);
    addProgress(dir, { phase: 'gates', gates: ['signature=passed'] });
    assert.deepEqual(verifyProgress(dir), []);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('missing-signature-mark names the rule, the contract and what to mark', () => {
  const m = missingMark();
  assert.equal(m.rule, 'missing-signature-mark');
  assert.match(m.detail, /data-signature/); assert.match(m.detail, /contract\.md, rule 9/);
});

test('docs: the contract, gates, screens and critic-contract all require the mark', () => {
  assert.match(doc('skills/director/references/contract.md'), /9\. \*\*The ownable move is marked `data-signature`\*\* \(New, Refine, Explore; required\)/);
  assert.match(doc('skills/director/references/contract.md'), /Ownable move: .*marked `data-signature` on/);
  assert.match(doc('skills/director/references/gates.md'), /missing-signature-mark/);
  assert.match(doc('agents/screens.md'), /data-signature/);
  assert.match(doc('agents/critic-contract.md'), /\*\*Signature mark\*\*/);
  assert.match(doc('skills/director/SKILL.md'), /missing-signature-mark/);
});

test('cli signature: a page with nothing marked fails missing-signature-mark (exit 1), not "not run"', { skip: skipChrome, timeout: 60000 }, () => {
  const r = cliRun('signature', join(FX, 'no-signature.html'));
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /FAIL missing-signature-mark/);
  const j = cliRun('signature', join(FX, 'no-signature.html'), '--json');
  assert.equal(j.status, 1); assert.equal(JSON.parse(j.stdout).findings[0].rule, 'missing-signature-mark');
  assert.equal(cliRun('signature', join(FX, 'no-signature.html'), '--sel', '.nothing').status, 2, 'an explicit selector that matches nothing is still not run');
});

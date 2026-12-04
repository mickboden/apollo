// The round-3..8 prune made the signature check optional again. Round 7 had required a data-signature
// mark on every New, Refine and Explore build, but the mark is a process marker the rater never sees
// (judged copies had to strip it), and timid/missing-signature did not track the rater's scores.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { findChrome } from '../scripts/lib/cdp.mjs';
import { REQUIRED_GATES } from '../scripts/lib/progress.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const skipChrome = findChrome(process.env) ? false : 'Chrome not installed';
const cliRun = (...a) => spawnSync(process.execPath, [join(here, '../scripts/cli.mjs'), ...a], { encoding: 'utf8' });
const FX = join(here, 'fixtures/round7');
const doc = (p) => readFileSync(join(here, '..', p), 'utf8');

test('signature is not a required gate in any lane', () => {
  for (const lane of Object.keys(REQUIRED_GATES)) assert.ok(!REQUIRED_GATES[lane].includes('signature'), lane);
});

test('docs: the ownable move is named in the contract, no data-signature mark is required', () => {
  assert.match(doc('skills/director/references/contract.md'), /9\. \*\*The ownable move is named\*\*/);
  assert.match(doc('skills/director/references/contract.md'), /No `data-signature` mark is required/);
  assert.doesNotMatch(doc('skills/director/references/gates.md'), /missing-signature-mark/);
  assert.doesNotMatch(doc('agents/screens.md'), /data-signature/);
  assert.match(doc('agents/critic-contract.md'), /\*\*Ownable move\*\*/);
  assert.match(doc('skills/director/references/gates.md'), /\*\*Signature\*\*[^\n]*Optional; no mark is required/);
});

test('cli signature: a page with nothing marked is not run (exit 2), not a failure', { skip: skipChrome, timeout: 60000 }, () => {
  const r = cliRun('signature', join(FX, 'no-signature.html'));
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /not run/);
  assert.equal(cliRun('signature', join(FX, 'no-signature.html'), '--sel', '.nothing').status, 2);
});

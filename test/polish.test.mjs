// Best-of-3 first screens and the judge-driven polish loop.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { recordFirst, recordVersion, verifyPolish, restoreBest, readPolish, summary, PolishError } from '../scripts/lib/polish.mjs';
import { COMMANDS } from '../scripts/cli.mjs';

const tmp = () => mkdtempSync(join(tmpdir(), 'polish-'));

test('best of 3: three distinct candidates, the best judge + bar total wins, an override needs a reason', () => {
  const d = tmp(); const f = ['a', 'b', 'c'].map((n) => { const p = join(d, `${n}.html`); writeFileSync(p, `<p>${n}</p>`); return p; });
  assert.equal(recordFirst(d, { candidates: f, scores: [3, 4, 2], bar: [3, 4, 3] }).first.chosen, 1);
  assert.throws(() => recordFirst(d, { candidates: f, scores: [3, 4, 2], pick: f[0] }), /override needs --reason/);
  const s = recordFirst(d, { candidates: f, scores: [3, 4, 2], pick: f[0], reason: 'a carries the brief; b is a stock layout' });
  assert.equal(s.first.overridden, true);
  assert.throws(() => recordFirst(d, { candidates: f.slice(0, 2), scores: [3, 4] }), /three distinct/);
  writeFileSync(f[2], '<p>a</p>');
  assert.throws(() => recordFirst(d, { candidates: f, scores: [3, 4, 2] }), /same file/);
});

test('polish loop: a fallen score fails and the best snapshot is restored; verify wants the best judged file', () => {
  const d = tmp(); const page = join(d, 'index.html');
  writeFileSync(page, 'v1'); recordVersion(d, { file: page, score: 3, flaws: 'cheap photos|text collides on phone|dull hero', now: 0 });
  assert.throws(() => recordVersion(d, { file: page, score: 3, flaws: 'only one' }), /top three flaws/);
  writeFileSync(page, 'v2'); let r = recordVersion(d, { file: page, score: 4, flaws: 'plain footer|weak second section|small type', now: 600000 });
  assert.deepEqual(r.findings.map((x) => x.rule), ['next-loop']);
  writeFileSync(page, 'v3'); r = recordVersion(d, { file: page, score: 3, flaws: 'plain footer|broken pin|small type', now: 1200000 });
  assert.ok(r.findings.some((x) => x.rule === 'score-fell'));
  assert.deepEqual(verifyPolish(d, { file: page }).map((x) => x.rule), ['not-best']);
  writeFileSync(page, 'v3 edited, never judged');
  assert.deepEqual(verifyPolish(d, { file: page }).map((x) => x.rule), ['unjudged-changes']);
  assert.equal(restoreBest(d, { file: page }).v, 2);
  assert.equal(readFileSync(page, 'utf8'), 'v2');
  assert.deepEqual(verifyPolish(d, { file: page }), []);
  const sm = summary(readPolish(d));
  assert.equal(sm.best.score, 4); assert.equal(sm.minutes, 20); assert.deepEqual(sm.best.flaws, ['plain footer', 'weak second section', 'small type']);
});

test('polish loop: the same top flaw twice asks for a change of method; a flat score stops the loop; 5 meets the target', () => {
  const d = tmp(); const page = join(d, 'index.html');
  writeFileSync(page, '1'); recordVersion(d, { file: page, score: 3, flaws: 'cheap photos|b|c' });
  writeFileSync(page, '2'); let r = recordVersion(d, { file: page, score: 4, flaws: 'Cheap photos|b|c' });
  assert.ok(r.findings.some((x) => x.rule === 'same-top-flaw'));
  assert.ok(r.findings.some((x) => x.rule === 'next-loop'));
  writeFileSync(page, '2b'); r = recordVersion(d, { file: page, score: 4, flaws: 'cheap photos|b|c' });
  assert.deepEqual(r.findings.map((x) => x.rule), ['flat-score'], 'a loop that did not move the score ends polishing');
  writeFileSync(page, '3'); r = recordVersion(d, { file: page, score: 5, flaws: '' });
  assert.ok(r.findings.some((x) => x.rule === 'target-met'));
  assert.throws(() => recordVersion(d, { file: page, score: 9, flaws: 'a|b|c' }), PolishError);
});

test('the CLI lists polish', () => assert.match(COMMANDS.polish, /Best-of-3/));

test('the docs carry best-of-3, the polish loop and the round-8 judge lessons', () => {
  const rd = (p) => readFileSync(join(import.meta.dirname, '..', p), 'utf8');
  const lane = rd('skills/director/references/lanes/new.md');
  for (const s of ['Best of 3, judged', 'polish first', '## 7b. Polish loop', 'Look below the fold', 'score-fell', 'polish verify']) assert.ok(lane.includes(s), s);
  const j = rd('agents/judge.md');
  for (const s of ['carried out well', 'Upward credit for a moment that lands', '## Pick mode', 'judge-pick.json', 'Scroll to the end at every size']) assert.ok(j.includes(s), s);
  assert.match(rd('agents/critic-bar.md'), /carried out well[\s\S]*really cool/);
});

test('polish tie-break: equal scores go to the newest snapshot; a snapshot that fails a hard gate is never handed over', () => {
  const d = tmp(); const page = join(d, 'index.html');
  writeFileSync(page, 'v1'); recordVersion(d, { file: page, score: 3, flaws: 'a|b|c', now: 0 });
  writeFileSync(page, 'v2'); recordVersion(d, { file: page, score: 3, flaws: 'a|b|c', now: 1 });
  writeFileSync(page, 'v3'); recordVersion(d, { file: page, score: 3, flaws: 'a|b|c', hardFail: 'mount', now: 2 });
  const sm = summary(readPolish(d));
  assert.equal(sm.best.v, 2, 'tie goes to the newest passing snapshot, not v1 and not the hard-failing v3');
  assert.deepEqual(verifyPolish(d, { file: page }).map((x) => x.rule), ['hard-gate-failed']);
  assert.equal(restoreBest(d, { file: page }).v, 2);
  assert.deepEqual(verifyPolish(d, { file: page }), []);
  writeFileSync(page, 'v4'); recordVersion(d, { file: page, score: 4, flaws: 'a|b|c', hardFail: ['scroll'], now: 3 });
  assert.equal(summary(readPolish(d)).best.v, 2, 'a higher score does not beat a hard gate');
  writeFileSync(page, 'v1'); assert.deepEqual(verifyPolish(d, { file: page }), [], 'an equal-scoring older snapshot may still be handed over');
});

test('best of 3: a weak core motion or material caps a direction (score ≤ motion + 1, material + 1)', () => {
  const d = tmp(); const f = ['a', 'b', 'c'].map((n) => { const p = join(d, `${n}.html`); writeFileSync(p, `<p>${n}</p>`); return p; });
  const s = recordFirst(d, { candidates: f, scores: [5, 4, 3], motion: [2, 4, 3], material: [3, 4, 2] });
  assert.equal(s.first.chosen, 1, 'the 5 with a crossfade proof counts as 3; b wins on its motion and material');
  assert.deepEqual(s.first.candidates.map((c) => c.counted), [3, 4, 3]);
  assert.throws(() => recordFirst(d, { candidates: f, scores: [4, 3, 3], motion: [2, 4] }), /one motion score/);
});

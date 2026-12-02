// Round-6 fixes, from the owner's blind round-5 ratings: a dated-slide opening, a phone app whose first
// screen never says what it is for, thin strokes on light grounds, layout jumps, verbose data copy and
// tone drift. The finish, motion, density and style gates also have their own test files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { findChrome } from '../scripts/lib/cdp.mjs';
import { slideTells, purposeFindings, purposeWords, isCryptic, resolveKind, judgeFirstScreen, IMPACT } from '../scripts/lib/first-screen.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const skipChrome = findChrome(process.env) ? false : 'Chrome not installed';
const cliRun = (...a) => spawnSync(process.execPath, [join(here, '../scripts/cli.mjs'), ...a], { encoding: 'utf8' });
const FS = join(here, 'fixtures/first-screen');
const rules = (f) => [...new Set(f.map((x) => x.rule))].sort();
const doc = (p) => readFileSync(join(here, '..', p), 'utf8');

// A measured desktop opening shaped like round 5's juice landing.
const r = (left, right, top, bottom) => ({ left, right, top, bottom });
const slide = () => ({
  vw: 1440, vh: 900,
  headline: { text: 'Fresh juice every morning', size: 72, words: 4, lines: 4, rect: r(48, 360, 120, 420) },
  pic: { widthShare: 0.47, share: 0.27, rect: r(720, 1392, 100, 620) },
  buttons: [{ label: 'Order now', filled: true, rect: r(48, 180, 600, 648), area: 6336 }, { label: 'Learn more', filled: false, outlined: true, rect: r(192, 330, 600, 648), area: 6624 }],
  text: [{ text: 'Fresh juice every morning', size: 72, words: 4 }, { text: 'Cold-pressed from whole fruit picked this week, bottled by hand in small batches and delivered to your door before breakfast, so every glass', size: 18, words: 30 }],
});

test('slideTells: split halves, a word-stacked headline, a body paragraph and a button pair are the slide template', () => {
  const m = slide();
  assert.deepEqual(slideTells(m).map((t) => t.tell), ['split-halves', 'word-stack', 'body-paragraph', 'button-pair']);
  const j = judgeFirstScreen(m, { kind: 'impact', width: 1440 });
  assert.deepEqual(rules(j.findings), ['dated-slide']);
  // Full bleed, type set into the picture, one action: none of the tells.
  const bleed = { ...m, pic: { widthShare: 1, share: 1, rect: r(0, 1440, 0, 900) }, headline: { ...m.headline, words: 6, lines: 2 }, buttons: [m.buttons[0]], text: [m.text[0]] };
  assert.deepEqual(slideTells(bleed), []);
  // Two tells alone pass; the phone width is not judged for impact.
  const two = { ...m, buttons: [m.buttons[0]], text: [m.text[0]] };
  assert.equal(slideTells(two).length, 2);
  assert.deepEqual(judgeFirstScreen(two, { kind: 'impact', width: 1440 }).findings, []);
  assert.deepEqual(judgeFirstScreen(m, { kind: 'impact', width: 390 }).findings, []);
  // A picture the type overlaps is not split halves.
  assert.ok(!slideTells({ ...m, pic: { ...m.pic, rect: r(300, 1000, 100, 620) } }).some((t) => t.tell === 'split-halves'));
  assert.equal(IMPACT.tells, 3);
});

test('purposeWords and isCryptic: nouns from the task, bare numbers and letters say nothing', () => {
  assert.deepEqual(purposeWords({ task: 'Book a catch-up lesson when a child has missed one' }), ['catch-up', 'lesson', 'child']);
  assert.deepEqual(purposeWords({ words: 'swim lessons, pool' }), ['swim', 'lesson', 'pool']);
  assert.deepEqual(purposeWords({ task: 'Find the rooms with high CO2 right now and act on them' }), ['room', 'high', 'co2']);
  for (const t of ['M', '30', '5/8', '17:15', '1', '']) assert.ok(isCryptic(t), t);
  for (const t of ['1 credit', 'Tue', 'Next lesson']) assert.ok(!isCryptic(t), t);
  assert.equal(resolveKind('landing'), 'impact');
  assert.equal(resolveKind('dashboard'), 'purpose');
  assert.equal(resolveKind('phone'), 'purpose');
  assert.equal(resolveKind('landing', { app: true }), 'purpose');
});

test('purposeFindings: an unnamed, cryptic first screen with no first tap fails; a labelled one passes', () => {
  const words = purposeWords({ task: 'Book a catch-up lesson when a child has missed one' });
  const bare = ['This week', 'M', 'T', 'W', 'T', 'F', 'S', 'S', '12', '13', '5/8', '1 credit', '17:15', '3'].map((text) => ({ text }));
  const cryptic = { buttons: [], text: [...bare, { text: 'Lessons', control: true, bottom: true }] };
  assert.deepEqual(rules(purposeFindings(cryptic, { words, app: true, width: 390 }).findings), ['cryptic-first-screen', 'no-first-action', 'purpose-unnamed']);
  const labelled = { buttons: [{ label: 'Book a catch-up lesson', filled: true, area: 20000 }, { label: 'See the timetable', filled: false, area: 20000 }], text: [{ text: 'Swim lessons' }, { text: "Theo missed Tuesday's lesson. You have 1 catch-up credit." }, { text: 'Thursday 17:15' }, { text: 'Book a catch-up lesson', control: true }] };
  const ok = purposeFindings(labelled, { words, app: true, width: 390 });
  assert.deepEqual(ok.findings, []);
  assert.deepEqual(ok.hits, ['catch-up', 'lesson']);
  // Three filled buttons of about the same size compete for the first tap.
  const rivals = { ...labelled, buttons: ['Book', 'Swap', 'Cancel'].map((label) => ({ label, filled: true, area: 20000 })) };
  assert.deepEqual(rules(purposeFindings(rivals, { words, app: true }).findings), ['competing-actions']);
  // Data screens are not asked for a filled button; the name only counts outside controls.
  assert.deepEqual(purposeFindings({ buttons: [], text: [{ text: 'Rooms' }, { text: 'CO2 ppm' }] }, { words: ['room'] }).findings, []);
  assert.deepEqual(rules(purposeFindings({ buttons: [], text: [{ text: 'Rooms', control: true }] }, { words: ['room'] }).findings), ['purpose-unnamed']);
});

test('cli first-screen: a slide hero fails and a full-bleed hero passes; a cryptic phone home fails and a labelled one passes', { skip: skipChrome, timeout: 90000 }, () => {
  const s = cliRun('first-screen', join(FS, 'slide.html'), '--type', 'landing', '--widths', '1440', '--out', join(here, '../.apollo/test-first-screen/slide'));
  assert.equal(s.status, 1, s.stdout + s.stderr);
  assert.match(s.stdout, /FAIL dated-slide @1440/);
  const b = cliRun('first-screen', join(FS, 'bleed.html'), '--type', 'landing', '--widths', '1440', '--out', join(here, '../.apollo/test-first-screen/bleed'));
  assert.equal(b.status, 0, b.stdout + b.stderr);
  const task = 'Book a catch-up lesson when a child has missed one';
  const c = cliRun('first-screen', join(FS, 'cryptic-app.html'), '--type', 'app', '--task', task, '--out', join(here, '../.apollo/test-first-screen/cryptic'));
  assert.equal(c.status, 1, c.stdout + c.stderr);
  assert.match(c.stdout, /FAIL purpose-unnamed @390/);
  assert.match(c.stdout, /FAIL cryptic-first-screen @390/);
  const l = cliRun('first-screen', join(FS, 'labelled-app.html'), '--type', 'app', '--task', task, '--out', join(here, '../.apollo/test-first-screen/labelled'));
  assert.equal(l.status, 0, l.stdout + l.stderr);
  assert.equal(cliRun('first-screen').status, 2, 'no target is not run');
  assert.equal(cliRun('first-screen', join(FS, 'missing.html')).status, 2, 'a missing file is not run');
});

// --- Direction: tone balance and a tone spec for hand-made work ---------------------------------
import { parseDirection, checkDirection, checkTone, handmadeCues, TONE_SPEC_KEYS } from '../scripts/lib/style.mjs';
const DIRS = join(here, 'fixtures/style/directions');
const dirOf = (f) => parseDirection(readFileSync(join(DIRS, f), 'utf8'));

test('direction-tone-balance: a mood mixing serious and playful needs a lead and accents, each with where it shows', () => {
  const law = dirOf('lawfirm.md');
  assert.deepEqual(checkTone(law), [], 'one register needs no TONE line');
  const mixed = { ...law, MOOD: 'serious and easy to navigate, with a playful, cute streak' };
  assert.deepEqual(rules(checkTone(mixed)), ['direction-tone-balance']);
  assert.deepEqual(rules(checkTone({ ...mixed, TONE: 'a balance of serious and playful' })), ['direction-tone-balance'], 'no lead, no where');
  assert.deepEqual(checkTone({ ...mixed, TONE: 'lead serious — navigation, booking and prices; accents playful — the dog drawings and the empty states' }), []);
  assert.deepEqual(checkTone({ ...mixed, MOOD: 'serious, never playful or cute' }), [], 'negated words do not count');
});

test('direction-tone-spec: hand-made imagery needs STROKE, TEXTURE, WONK, TYPE-FIT, PALETTE, DO and DONT, each concrete', () => {
  const bakery = dirOf('bakery.md');
  assert.deepEqual(checkDirection(bakery), []);
  assert.deepEqual(handmadeCues(bakery).sort(), ['crayon', 'drawn', 'naive']);
  assert.deepEqual(handmadeCues(dirOf('techno.md')), [], '"no illustration" is not a cue');
  const bare = Object.fromEntries(Object.entries(bakery).filter(([k]) => !TONE_SPEC_KEYS.includes(k)));
  const f = checkTone(bare);
  assert.deepEqual(rules(f), ['direction-tone-spec']);
  for (const k of TONE_SPEC_KEYS) assert.match(f[0].detail, new RegExp(`${k} missing`));
  const vague = checkTone({ ...bakery, STROKE: 'a soft crayon line', WONK: 'a little', PALETTE: 'warm crayon colours', DO: 'be consistent' });
  assert.match(vague[0].detail, /STROKE names no width in px; WONK names no number.*PALETTE lists fewer than two hex values; DO is under six words/);
  assert.deepEqual(rules(checkTone({ ...dirOf('lawfirm.md'), IMAGERY: 'gouache paintings of the high street' })), ['direction-tone-spec']);
});

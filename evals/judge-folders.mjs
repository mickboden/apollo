#!/usr/bin/env node
// Blind judge folders for a round, in both reading orders (round 10: one order favours A; see mergeOrders in
// lib/judge.mjs). For every case: <out>/<case>/ with A.html, B.html (the rater's sides from sheets-key.json),
// Before.html on Refine and Fix, brief.md and scratch/; and <out>/<case>.swap/ with the same pages, A and B
// exchanged. Spawn one fresh judge per folder (agents/judge.md); `rater.mjs build --prefill <out>` merges each
// pair back to the rater's sides: the winner stands only when both orders agree, else tie.
//
//   node evals/judge-folders.mjs <runRoot> --out <dir> [--round r] [--one-order] [--cases a,b]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from '../scripts/lib/args.mjs';
import { raterData } from './lib/rater.mjs';
import { SWAP_SUFFIX } from './lib/judge.mjs';

export function judgeFolders(runRoot, out, { round, oneOrder = false, cases } = {}) {
  const { data } = raterData(runRoot, { round, cases });
  const made = [];
  for (const c of data.cases) {
    const brief = `${c.task}\n\n${c.facts.length ? `Facts:\n${c.facts.map((f) => `- ${f}`).join('\n')}\n` : ''}`;
    const orders = oneOrder ? [['', c.A, c.B]] : [['', c.A, c.B], [SWAP_SUFFIX, c.B, c.A]];
    for (const [suffix, a, b] of orders) {
      const d = join(out, `${c.id}${suffix}`); mkdirSync(join(d, 'scratch'), { recursive: true });
      writeFileSync(join(d, 'A.html'), a); writeFileSync(join(d, 'B.html'), b);
      if (c.before) writeFileSync(join(d, 'Before.html'), c.before);
      writeFileSync(join(d, 'brief.md'), brief);
      made.push(d);
    }
  }
  return made;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { flags, positionals: [root] } = parseArgs(process.argv.slice(2), { string: ['out', 'round', 'cases'], boolean: ['one-order'] });
  if (!root || !flags.out) { console.error('Usage: node evals/judge-folders.mjs <runRoot> --out <dir> [--round r] [--one-order] [--cases a,b]'); process.exit(2); }
  const made = judgeFolders(resolve(root), resolve(flags.out), { round: flags.round, oneOrder: !!flags['one-order'], cases: flags.cases?.split(',').map((s) => s.trim()) });
  console.log(`${made.length} judge folders in ${resolve(flags.out)}${flags['one-order'] ? ' (one order: the pre-fill will warn it is not order-checked)' : ' (each case twice: <case> and <case>.swap; one fresh judge per folder)'}`);
}

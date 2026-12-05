#!/usr/bin/env node
// Apollo CLI — deterministic checks and profile tools used by the Director and its agents.
// Exit codes: 0 clean · 1 findings (gate failed) · 2 could not run.
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { nodeProblem } from './lib/node-version.mjs';

export const COMMANDS = {
  doctor: 'Check Node, Chrome, profiles and plugin root, with a fix for each problem (and report optional Superpowers): doctor [--json] [--skip-chrome] [--cleanup] (--cleanup kills Chrome left running by killed runs; also reports machine load, which relaxes timing limits)',
  progress: 'Checkpoint a run so it can resume: progress start | add | time | override | show | done | clear',
  move: 'The signature move built first as a standalone demo, from a library pattern rated 5 (or kept 4) unless none fits, and judged alone by a fresh judge (pattern anchors, 5 to go on the page, 12-min box): move start --name <slug> --what "<move>" --from <pattern> | --scratch "<why>" | record --file f --score n --flaws "a|b" | show',
  skeleton: 'Landing and editorial pages start from the best-fitting rated whole-page skeleton, adapted: skeleton start --from <skeleton> | --none "<why>" | show',
  stretches: 'Every stretch, the first screen included, judged fresh at 1440/1024/390; the page passes only at 5+ everywhere, a stretch under 5 is rebuilt from stock, never overridden: stretches record --file f --stretch "name (source)=5/5/4: flaw" ...',
  'judge-brief': 'A fresh-context judge brief (page, request, core task; no build history) for the in-job self-judge, move judge or joins judge: judge-brief --mode solo|move|joins|stretches --page f --request "..." --task "..." --out dir',
  joins: 'The stretches between and below the patterns, each judged on its own by a fresh judge (under 4 fails, under 3 is rebuilt from a library section pattern or cut, never overridden; the page scores at most one above the weakest): joins record --file f --stretch "name=score: flaw" ...',
  gates: 'Run the lane\'s CLI gates at once (Chrome gates in parallel, timing-sensitive ones after them, alone) and record them: gates <file> --lane new|refine|fix [--type t] [--steps flow.json] [--project dir] [--record]',
  polish: 'Best-of-3 first screens and the judge-driven polish loop: polish first --candidates a,b,c --scores 3,4,2 | record --file f --score n --flaws "a|b|c" (fails when the score fell) | restore | verify (hand over the best judged snapshot) | show',
  context: 'Print the merged design context (base → personal → brands → project)',
  profile: 'Create a profile: profile init personal | profile init brand <name>',
  project: 'Create the project layer: project init [--brand a,b] [--commit]',
  learn: 'Save a lesson to a layer: learn --layer <l> --rule "<text>" [--evidence "<text>"]',
  lint: 'Scan source files for slop patterns: lint <paths...> [--project dir] [--json]',
  render: 'Render widths × themes × zoom and find overflow/overlap: render <url|file>',
  change: 'How much a Fix or Refine changed; with --weak a near-identical page fails the lift, with --structure a page that kept the old skeleton fails as a reskin: change <before> <after> [--weak] [--structure]',
  density: 'Measure the information budget per artifact type (first screen, page, type sizes, colour as signal, ambient motion, measure): density <url|file> --type <type>',
  flow: 'Walk the core task tap by tap on a phone (tab bar, thumb reach, dead ends): flow <url|file> --steps <flow.json> [--app]',
  motion: 'Measure frame timing and animated properties; after a --click or --eval, content that jumps to a new place in one frame fails layout-jump: motion <url|file> [--click sel]; --opening: the first 2s on a mid laptop fail opening-jank',
  scroll: 'Scrub the whole scroll range at 1440, 1024 and 390; fail on blank frames, reveals that never fire and animated layers that break (through text, across seams, cut, jumping, half-faded): scroll <url|file> [--samples 16] [--sizes desktop,laptop,phone]',
  'first-screen': 'The first screen on its own: sites and posters fail a dated-slide opening (split halves, word-stacked headline, body paragraph, button pair); apps and data screens fail when the screen does not say what it is for or what to tap first: first-screen <url|file> [--type t] [--app] [--words "nouns"] [--task "line"] [--steps flow.json]',
  mount: 'Robustness: the page loaded hidden in a 0×0 frame and then shown, and opened at the phone size and resized, still renders and moves, and every canvas follows its box: mount <url|file> [--width 1440] [--motion] [--out dir]',
  finish: 'The finish pass as a hard check at 1440 and 390: radius and shadow mix, section rhythm, near-miss edges, type steps too close, stretched or blown-up images, controls with no states, thin strokes on a light ground: finish <url|file> [--widths 1440,390]',
  privacy: 'Scan a folder for private data before publishing: privacy [dir]',
  board: 'Rating board: board serve <deck.json> | board results <deck.json>',
  migrate: 'Move overlapping design skills aside (reversible): migrate [--dry-run] [--undo]',
  locate: 'Find an upstream skill folder: locate <skill> (or <plugin>:<skill>)',
  bar: 'The quality bar per artifact type: bar --list | bar <type> [--project dir] | bar compare <build> --refs <a,b> [--type t]',
  direction: 'Is the style decided from the brief (ground, colour, type, tools, why)? direction [--project dir] [--file path] [--brief "..."] [--json]',
  style: 'Read the look a build shipped and compare it with its Direction: style <url|file> [--project dir] [--json]',
  palette: 'Is the palette an AI default or predictable from the brief, and what does a source photograph give? palette <url|file> [--type t] [--guess "#hex,#hex"] [--guess-page <file>] | palette sample <image>',
  scenes: 'Does a scroll story have a signature animation and designed scene changes? scenes <url|file> [--width 1440] [--out dir] [--json]',
  assets: 'Real materials with no key: CC0 / public-domain photos (Openverse, Wikimedia Commons), models, HDRIs and textures (Poly Haven, Khronos), verified for real pixel size, recorded with credits: assets search "<shot>" [--kind photo|model|hdri|texture] [--sheet png] | assets add <n> [--focus x,y,w,h] | assets list [--html]',
  imagery: 'Are the photos good enough and one set? dim, low-detail, past native width, weak product photo, mixed grade: imagery <url|file> [--width 1440] [--out dir] [--json]',
  signature: 'Is the ownable move at hero scale on the first screen? signature <url|file> [--sel "css"] [--width 1440] (marks: data-signature)',
  patterns: 'The pattern library, proven building blocks to adapt (not copy): patterns list | show <name> | pick --brief "..." | check <file> (fails pattern-unadapted: a pattern shipped with its demo look) | compose a,b (what breaks when patterns share a page) | validate',
  handmade: 'Hand-made toolkit pieces: handmade filters [--ink #hex] (paint, crayon, rough, stamp) | handmade stroke "x,y x,y ..." [--width 3] (a pressure stroke)',
  variety: 'Does a round of outputs share one look (ground, two-tone headlines, display face)? variety <file|dir|url...> [--json]',
  'eval-deck': 'Build or score a blind A/B deck: eval-deck <dirA> <dirB> --out <dir> [--cases-dir <dir>] | --score <dir>',
};

function usage() {
  const w = Math.max(...Object.keys(COMMANDS).map((k) => k.length));
  return ['Usage: cli.mjs <command> [args]   (any command: --cdp-timeout <ms>, or APOLLO_CDP_TIMEOUT_MS)', '', ...Object.entries(COMMANDS).map(([k, v]) => `  ${k.padEnd(w)}  ${v}`)].join('\n');
}

export async function main(argv, { version = process.version } = {}) {
  const tooOld = nodeProblem(version); // before any command loads: older Node fails later with confusing errors
  if (tooOld) { console.error(tooOld); return 2; }
  // Global: --cdp-timeout <ms> for every Chrome command and navigation (same as APOLLO_CDP_TIMEOUT_MS).
  const ti = argv.indexOf('--cdp-timeout');
  if (ti >= 0) { const v = Number(argv[ti + 1]); if (!(v >= 1000)) { console.error('--cdp-timeout needs a number of milliseconds (1000 or more)'); return 2; } process.env.APOLLO_CDP_TIMEOUT_MS = String(Math.round(v)); argv = [...argv.slice(0, ti), ...argv.slice(ti + 2)]; }
  const [cmd, ...args] = argv;
  if (!cmd || cmd === '--help' || cmd === '-h') { console.log(usage()); return cmd ? 0 : 2; }
  if (!Object.hasOwn(COMMANDS, cmd)) { console.error(`Unknown command: ${cmd}\n\n${usage()}`); return 2; }
  const here = dirname(fileURLToPath(import.meta.url));
  const mod = await import(pathToFileURL(join(here, 'lib/commands', `${cmd}.mjs`)).href);
  return mod.run(args);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (err) => { console.error(err?.message || err); process.exitCode = 2; });
}

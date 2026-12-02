import { handStroke, handFilters } from '../handmade.mjs';
import { parseArgs } from '../args.mjs';

const USAGE = 'Usage: handmade filters [--ink "#hex"] [--seed n]\n       handmade stroke "x,y x,y x,y ..." [--width 3] [--wobble 1.2] [--seed n]';

// Prints the hand-made toolkit's SVG pieces (handmade.md): the round-5 paint, crayon, rough and stamp
// filters, and a pressure stroke as a filled path.
export async function run(argv) {
  const [sub, ...rest] = argv;
  const { flags, positionals } = parseArgs(rest, { string: ['ink', 'seed', 'width', 'wobble'] });
  const seed = flags.seed ? Number(flags.seed) : undefined;
  if (sub === 'filters') { console.log(handFilters({ ...(flags.ink && { ink: flags.ink }), ...(seed && { seed }) })); return 0; }
  if (sub === 'stroke' && positionals[0]) {
    const pts = positionals[0].trim().split(/\s+/).map((p) => p.split(',').map(Number));
    if (pts.length < 2 || pts.some((p) => p.length !== 2 || p.some((v) => !Number.isFinite(v)))) { console.error(`handmade: points are "x,y x,y ..."\n${USAGE}`); return 2; }
    console.log(`<path d="${handStroke(pts, { ...(flags.width && { width: Number(flags.width) }), ...(flags.wobble && { wobble: Number(flags.wobble) }), ...(seed && { seed }) })}" fill="currentColor"/>`);
    return 0;
  }
  console.error(USAGE); return 2;
}

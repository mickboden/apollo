import { parseArgs } from '../args.mjs';
import { startSkeleton, readProgress, ProgressError } from '../progress.mjs';
import { adaptable, loadPatterns, pickSource, roleOf, skeletonKind, statusLabel } from '../patterns.mjs';

const USAGE = `Usage:
  skeleton start (--from <skeleton> | --none "<why>") [--project <dir>] [--dir <library>]
      a landing or editorial page starts from the best-fitting rated whole-page skeleton (patterns pick --skeleton
      --brief "<request>" --type <type>) and adapts it to the brand; --none only when the library has no rated
      skeleton of this kind
  skeleton show [--project <dir>]`;

export async function run(argv) {
  const [sub, ...rest] = argv;
  let flags;
  try { ({ flags } = parseArgs(rest, { string: ['project', 'from', 'none', 'dir'] })); }
  catch (e) { console.error(`${e.message}\n\n${USAGE}`); return 2; }
  const dir = flags.project || process.cwd();
  try {
    if (sub === 'start') {
      const s = readProgress(dir);
      if (!s) throw new ProgressError('no run in progress: `progress start --lane new --type <type> --request "..."` first');
      let from = null;
      if (flags.from) {
        const p = loadPatterns(flags.dir).find((x) => x.name === flags.from);
        if (!p) { console.error(`skeleton: no library pattern "${flags.from}" (patterns pick --skeleton lists them)`); return 2; }
        if (roleOf(p) !== 'skeleton') { console.error(`skeleton: ${p.name} is a ${roleOf(p)}, not a whole-page skeleton`); return 2; }
        if (!adaptable(p.meta)) { console.error(`skeleton: ${p.name} is ${statusLabel(p.meta) || 'unrated'}; a page starts from a skeleton rated 5 or kept at 4`); return 2; }
        if (s.kind && skeletonKind(p) && skeletonKind(p) !== s.kind) { console.error(`skeleton: ${p.name} is a ${skeletonKind(p)} skeleton; this run is a ${s.kind} page`); return 2; }
        from = { name: p.name, status: p.meta.rating.status, score: p.meta.rating.score, demo: p.demo };
      } else if (flags.none) {
        const have = pickSource('', { role: 'skeleton', type: s.type, dir: flags.dir });
        if (have.length) { console.error(`skeleton: the library has ${have.length} rated skeleton(s) for this kind (${have.map((x) => x.name).join(', ')}): start from the best fit, never from scratch`); return 2; }
        if (String(flags.none).trim().split(/\s+/).length < 4) { console.error('skeleton: --none must say why in a sentence'); return 2; }
      }
      startSkeleton(dir, { from, scratch: flags.none });
      console.log(from ? `skeleton: ${from.name} (${from.status} ${from.score}). Copy ${from.demo} with its pattern.css/js into the page and adapt it to the brand; keep its sections, proportions and motion mechanics. Every stretch must score 5+ at 1440, 1024 and 390 (stretches record).` : 'skeleton: none recorded; compose from rated patterns and sections; every stretch must still score 5+ at three sizes.');
      return 0;
    }
    if (sub === 'show') { const s = readProgress(dir); console.log(s?.skeleton ? JSON.stringify(s.skeleton, null, 2) : 'skeleton: none started'); return 0; }
    console.error(USAGE); return 2;
  } catch (e) {
    if (e instanceof ProgressError) { console.error(`skeleton: ${e.message}`); return 2; }
    throw e;
  }
}

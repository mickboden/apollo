import { loadContext, renderContextMarkdown } from '../profiles.mjs';
import { parseArgs } from '../args.mjs';

export async function run(argv) {
  const { flags } = parseArgs(argv, { string: ['project'], boolean: ['json'] });
  const ctx = loadContext({ projectDir: flags.project || process.cwd() });
  console.log(flags.json ? JSON.stringify(ctx, null, 2) : renderContextMarkdown(ctx));
  // An unknown dial value is an error, not a fallback to the base dial (round 6, r6-01).
  if (ctx.errors.length) { for (const e of ctx.errors) console.error(`context: ${e}`); return 2; }
  return 0;
}

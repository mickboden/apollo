import { initProject } from '../profile-tools.mjs';
import { parseArgs } from '../args.mjs';

export async function run(argv) {
  const { flags, positionals } = parseArgs(argv, { string: ['brand', 'dir', 'project'], boolean: ['commit'] });
  if (positionals[0] !== 'init') { console.error('Usage: project init [--brand a,b] [--commit] [--project <dir>] (--dir is the same)'); return 2; }
  const brands = flags.brand ? flags.brand.split(',').map((s) => s.trim()).filter(Boolean) : [];
  console.log(`Project layer at ${initProject({ projectDir: flags.project || flags.dir || process.cwd(), brands, commit: !!flags.commit })}`);
  return 0;
}

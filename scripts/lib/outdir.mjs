// Where a command writes its frames and logs when --out is not given. Round 10: the default .apollo/<cmd>/ under
// the current folder put gate output into a judge's case folder, and arms that shared /tmp overwrote each
// other's scratch. Order: --out, then $APOLLO_OUT_DIR/<cmd>/<time>, then <--project>/.apollo/<cmd>/<time>, then
// ./.apollo/<cmd>/<time> as before. Scratch for a run: <project>/.design/tmp (made by `progress start`); an eval
// arm also sets TMPDIR to its own short folder (/tmp/<arm>-<round>: a deep one breaks Chrome's socket path) (Chrome profiles and temp files follow os.tmpdir()).
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const stamp = () => new Date().toISOString().replace(/[:.]/g, '-');
export function defaultOut(cmd, { out, project, env = process.env } = {}) {
  if (out) return out;
  if (env.APOLLO_OUT_DIR) return join(env.APOLLO_OUT_DIR, cmd, stamp());
  return join(project || '.', '.apollo', cmd, stamp());
}
export function scratchDir(project = process.cwd()) { const d = join(project, '.design', 'tmp'); mkdirSync(d, { recursive: true }); return d; }

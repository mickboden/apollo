// How much did a change actually change? Compares two versions of a page statement by statement
// (CSS declarations, script statements, tags), so reformatting and minified files count fairly.
// A Fix or Refine on a page that is below the bar has to lift it; a near-identical page is a failed lift.
import { readFileSync, statSync, readdirSync } from 'node:fs';
import { join, extname, relative } from 'node:path';
import { TargetError } from './cdp.mjs';

export const MIN_LIFT = 0.35; // share of statements that must change when the start page was below the bar
const SOURCE_EXT = new Set(['.html', '.htm', '.css', '.scss', '.js', '.mjs', '.jsx', '.ts', '.tsx', '.vue', '.svelte', '.astro']);
const SKIP = new Set(['node_modules', '.git', 'dist', 'build', '.next', '.apollo', '.design']);

export function statements(text) {
  return String(text)
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .split(/\n|;|\{|\}|(?=<[a-zA-Z/!])|(?<=>)/)
    .map((s) => s.replace(/\s+/g, ' ').replace(/\s*([:,=()>])\s*/g, '$1').trim())
    .filter((s) => s.length > 1);
}

// Longest common subsequence length, two rows (statements of a page: a few thousand at most).
export function lcsLength(a, b) {
  if (!a.length || !b.length) return 0;
  const ids = new Map(); const id = (s) => { if (!ids.has(s)) ids.set(s, ids.size); return ids.get(s); };
  const A = Int32Array.from(a, id); const B = Int32Array.from(b, id);
  let prev = new Int32Array(B.length + 1); let cur = new Int32Array(B.length + 1);
  for (let i = 1; i <= A.length; i++) {
    for (let j = 1; j <= B.length; j++) cur[j] = A[i - 1] === B[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
    [prev, cur] = [cur, prev];
  }
  return prev[B.length];
}

function readSide(p) {
  let st;
  try { st = statSync(p); } catch { throw new TargetError(`not found: ${p}`); }
  if (!st.isDirectory()) return { [p]: readFileSync(p, 'utf8') };
  const out = {};
  const walk = (d) => { for (const e of readdirSync(d)) { if (SKIP.has(e)) continue; const f = join(d, e); const s = statSync(f); if (s.isDirectory()) walk(f); else if (SOURCE_EXT.has(extname(f).toLowerCase())) out[relative(p, f)] = readFileSync(f, 'utf8'); } };
  walk(p);
  return out;
}

export function compareVersions(beforePath, afterPath) {
  const before = readSide(beforePath); const after = readSide(afterPath);
  const single = Object.keys(before).length === 1 && Object.keys(after).length === 1;
  const pairs = single ? [[Object.values(before)[0], Object.values(after)[0]]] : [...new Set([...Object.keys(before), ...Object.keys(after)])].map((k) => [before[k] ?? '', after[k] ?? '']);
  let kept = 0; let total = 0; let bytesBefore = 0; let bytesAfter = 0; let nb = 0; let na = 0;
  for (const [b, a] of pairs) {
    const sb = statements(b); const sa = statements(a);
    kept += lcsLength(sb, sa); total += Math.max(sb.length, sa.length);
    nb += sb.length; na += sa.length; bytesBefore += Buffer.byteLength(b); bytesAfter += Buffer.byteLength(a);
  }
  const share = total ? +(1 - kept / total).toFixed(3) : 0;
  return { share, kept, statementsBefore: nb, statementsAfter: na, bytesBefore, bytesAfter, files: pairs.length };
}

export function judgeLift(r, { weak = false, min = MIN_LIFT } = {}) {
  if (!weak) return [];
  return r.share < min ? [{ rule: 'minimal-diff', detail: `only ${Math.round(r.share * 100)}% of the page changed (${r.bytesBefore} → ${r.bytesAfter} bytes) on a start page that was below the bar; a lift needs at least ${Math.round(min * 100)}%: rework composition, type and imagery, not just the reported defect` }] : [];
}

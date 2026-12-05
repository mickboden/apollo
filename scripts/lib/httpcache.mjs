// A small disk cache for GET requests, shared by every run on the machine: asset searches, the 128 KB size
// probes behind them, and web fonts. Round 9: each page spent minutes on the same searches, probes and font
// downloads another arm (or the same arm after a restart) had already made.
// Location: APOLLO_CACHE_DIR, else ~/.cache/apollo/http. Only 2xx answers are kept; entries expire after
// APOLLO_CACHE_DAYS (default 7). APOLLO_NO_CACHE=1 turns it off.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

export const cacheDir = (env = process.env) => env.APOLLO_CACHE_DIR || join(homedir(), '.cache', 'apollo', 'http');
const KEEP = ['content-type', 'content-range', 'content-length', 'access-control-allow-origin'];

export function cachingFetch(fetchFn = fetch, { dir = cacheDir(), days = Number(process.env.APOLLO_CACHE_DAYS || 7), off = process.env.APOLLO_NO_CACHE === '1', stats = { hits: 0, misses: 0 } } = {}) {
  const wrapped = async (url, opts = {}) => {
    const method = String(opts.method || 'GET').toUpperCase();
    if (off || method !== 'GET') return fetchFn(url, opts);
    const h = opts.headers || {}; const range = h.range || h.Range || '';
    const key = createHash('sha256').update(`${url}\n${range}\n${h.accept || ''}\n${h['user-agent'] || ''}`).digest('hex').slice(0, 32);
    const meta = join(dir, `${key}.json`), body = join(dir, `${key}.bin`);
    try {
      if (existsSync(meta) && existsSync(body) && Date.now() - statSync(meta).mtimeMs < days * 864e5) {
        const m = JSON.parse(readFileSync(meta, 'utf8')); stats.hits++;
        return new Response(readFileSync(body), { status: m.status, headers: m.headers });
      }
    } catch { /* a broken entry is a miss */ }
    stats.misses++;
    const r = await fetchFn(url, opts);
    if (!r.ok) return r;
    const buf = Buffer.from(await r.arrayBuffer());
    const headers = {}; for (const k of KEEP) { const v = r.headers.get(k); if (v != null) headers[k] = v; }
    try { mkdirSync(dir, { recursive: true }); writeFileSync(body, buf); writeFileSync(meta, JSON.stringify({ url: String(url), status: r.status, headers, at: new Date().toISOString() })); } catch { /* read-only disk: no cache */ }
    return new Response(buf, { status: r.status, headers });
  };
  wrapped.stats = stats;
  return wrapped;
}

// Web fonts as local files: fetch a family's CSS from Fontshare or Google Fonts once, download every font
// file it names, and write a fonts.css with relative URLs, so the page works under file://, offline and in
// the rater's frames. Round 9: Fontshare returned only the first family when families were combined, and its
// protocol-relative URLs (//cdn.fontshare.com) broke under file://; every arm worked around it by hand.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { createHash } from 'node:crypto';

// A current desktop Chrome: Google Fonts answers woff2 only to a browser it recognises.
const BROWSER_UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

export function fontCssUrl(family, { source = 'fontshare', weights = [400, 700], italic = false } = {}) {
  const w = [...new Set(weights.map(Number))].sort((a, b) => a - b);
  if (source === 'fontshare') {
    // One family per request (the API drops the rest); italics are the weight + 1 (fontshare-multi-family lint rule).
    const ws = italic ? w.flatMap((x) => [x, x + 1]) : w;
    return `https://api.fontshare.com/v2/css?f[]=${encodeURIComponent(family.toLowerCase().replace(/\s+/g, '-'))}@${ws.join(',')}&display=swap`;
  }
  if (source === 'google') {
    const axis = italic ? `ital,wght@${[...w.map((x) => `0,${x}`), ...w.map((x) => `1,${x}`)].join(';')}` : `wght@${w.join(';')}`;
    return `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}:${axis}&display=swap`;
  }
  throw new Error(`unknown font source ${source} (fontshare or google)`);
}

// Every url(...) in a CSS file, made absolute (protocol-relative and relative URLs included).
export function fontUrls(css, base) {
  const out = [];
  for (const m of css.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)) out.push({ raw: m[0], url: new URL(m[2].startsWith('//') ? `https:${m[2]}` : m[2], base).href });
  return out;
}

export async function fetchFont(family, { source = 'fontshare', weights, italic, out = 'fonts', fetchFn = fetch } = {}) {
  const cssUrl = fontCssUrl(family, { source, weights, italic });
  const r = await fetchFn(cssUrl, { headers: { 'user-agent': BROWSER_UA, accept: 'text/css,*/*' } });
  if (!r.ok) throw new Error(`${r.status} from ${new URL(cssUrl).host} for ${family}`);
  let css = await r.text();
  if (!/@font-face/.test(css)) throw new Error(`no @font-face for "${family}" on ${source}: check the family name`);
  mkdirSync(out, { recursive: true });
  const files = [];
  for (const u of fontUrls(css, cssUrl)) {
    const ext = (/\.(woff2|woff|ttf|otf)(\?|$)/.exec(u.url) || [, 'woff2'])[1];
    const name = `${family.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${createHash('sha1').update(u.url).digest('hex').slice(0, 8)}.${ext}`;
    if (!files.some((f) => f.name === name)) {
      const fr = await fetchFn(u.url, { headers: { 'user-agent': BROWSER_UA } });
      if (!fr.ok) throw new Error(`${fr.status} for ${u.url}`);
      writeFileSync(join(out, name), Buffer.from(await fr.arrayBuffer()));
      files.push({ name, url: u.url });
    }
    css = css.split(u.raw).join(`url("${name}")`);
  }
  const cssFile = join(out, `${family.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.css`);
  writeFileSync(cssFile, `/* ${family} from ${source} (${cssUrl}), files saved locally */\n${css}`);
  return { family, source, css: cssFile, files: files.map((f) => join(out, f.name)), link: `<link rel="stylesheet" href="${basename(out)}/${basename(cssFile)}">` };
}

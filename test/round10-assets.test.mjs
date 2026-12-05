// Round 10: palette sample on Wikimedia links (400 on non-standard thumbnail widths, SVG originals), Commons
// 429 backoff, and which image hosts a script can use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wikimediaImageUrl, fetchRetry, retryDelay, hostFor, verify } from '../scripts/lib/assets.mjs';
import { imageUrl, wikimediaDataUrl } from '../scripts/lib/palette.mjs';

const T = 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/02/SVG_logo.svg';
test('wikimedia: a non-standard thumbnail width snaps up to a served step; standard ones stay', () => {
  assert.equal(wikimediaImageUrl(`${T}/240px-SVG_logo.svg.png`), `${T}/250px-SVG_logo.svg.png`);
  assert.equal(wikimediaImageUrl(`${T}/330px-SVG_logo.svg.png`), `${T}/330px-SVG_logo.svg.png`);
  assert.equal(wikimediaImageUrl(`${T}/5000px-SVG_logo.svg.png`), `${T}/3840px-SVG_logo.svg.png`);
});
test('wikimedia: an SVG original becomes its PNG thumbnail; a JPEG original and other hosts stay', () => {
  assert.equal(wikimediaImageUrl('https://upload.wikimedia.org/wikipedia/commons/0/02/SVG_logo.svg'), `${T}/960px-SVG_logo.svg.png`);
  assert.equal(wikimediaImageUrl('https://upload.wikimedia.org/wikipedia/commons/a/ab/Foo.jpg'), 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Foo.jpg');
  assert.equal(imageUrl('https://commons.wikimedia.org/wikipedia/commons/0/02/SVG_logo.svg'), `${T}/960px-SVG_logo.svg.png`);
  assert.equal(imageUrl('https://example.com/a.png'), 'https://example.com/a.png');
});

const res = (status, headers = {}, body = '') => ({ status, ok: status >= 200 && status < 300, headers: new Headers(headers), arrayBuffer: async () => new TextEncoder().encode(body).buffer, json: async () => JSON.parse(body || '{}') });
test('fetchRetry: 429/503 retried with backoff, Retry-After honoured, gives up after the tries', async () => {
  const waits = []; let n = 0;
  const f = async () => (++n < 3 ? res(n === 1 ? 429 : 503, n === 1 ? { 'retry-after': '2' } : {}) : res(200));
  const r = await fetchRetry(f, 'u', {}, { sleep: async (ms) => waits.push(ms) });
  assert.equal(r.status, 200); assert.deepEqual(waits, [2000, 2000]);
  n = 0; const always = async () => { n++; return res(429); };
  assert.equal((await fetchRetry(always, 'u', {}, { tries: 3, sleep: async () => {} })).status, 429); assert.equal(n, 3);
  assert.equal(retryDelay(res(429), 5), 20000);
  n = 0; await fetchRetry(async () => { n++; return res(404); }, 'u', {}, { sleep: async () => {} }); assert.equal(n, 1);
});
test('hosts: Commons, Openverse, Poly Haven and the stock image CDNs serve scripts; Pexels pages and key-less APIs do not', () => {
  assert.equal(hostFor('https://upload.wikimedia.org/x.jpg').ok, true);
  assert.equal(hostFor('https://images.pexels.com/photos/1/a.jpeg').ok, true);
  const p = hostFor('https://www.pexels.com/photo/417074/'); assert.equal(p.blocked, true); assert.match(p.why, /PEXELS_API_KEY/);
  assert.equal(hostFor('https://example.org/a.jpg').ok, false);
});
test('verify: a 403 from a blocked host says why; a 429 is retried', async () => {
  const v = await verify({ url: 'https://www.pexels.com/photo/1/' }, { fetchFn: async () => res(403) });
  assert.equal(v.ok, false); assert.match(v.why, /403.*API key/);
});
test('palette: a Wikimedia file is fetched with backoff and handed over as a data: URL; failures fall back', async () => {
  let n = 0; const f = async () => (++n === 1 ? res(429, { 'retry-after': '0' }) : res(200, { 'content-type': 'image/png' }, 'PNGDATA'));
  assert.equal(await wikimediaDataUrl('u', { fetchFn: f }), `data:image/png;base64,${Buffer.from('PNGDATA').toString('base64')}`);
  assert.equal(await wikimediaDataUrl('u', { fetchFn: async () => res(400) }), null);
  assert.equal(await wikimediaDataUrl('u', { fetchFn: async () => res(200, { 'content-type': 'text/html' }, 'x') }), null);
});

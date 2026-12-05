// `assets stage`: a real CC0 model on the product-stage preset (kit/product-stage.js), written as a page.
// And the rule behind it: a model fits when it is the same kind of object as the product (a vase for a vase
// brand, a camera for a camera), "closest" when only its family matches (a tea set for a teapot), else none:
// then photography is the hero and no primitive geometry stands in for the product (three-d.md).
import { copyFileSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PRESET = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'skills', 'director', 'references', 'kit', 'product-stage.js');
export const DEFAULT_HDRI = { id: 'studio_small_09', url: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/studio_small_09_1k.hdr', title: 'Studio Small 09', creator: 'Sergej Majboroda' };

const STOP = new Set('a an the of and or with for in on my our your new handmade hand made premium luxury modern classic small large'.split(' '));
const sing = (w) => (/ies$/.test(w) ? `${w.slice(0, -3)}y` : /(ss|us)$/.test(w) ? w : /s$/.test(w) ? w.slice(0, -1) : w);
// Family words: an object of the same family is a "closest" fit, never an exact one.
export const FAMILIES = [['vase', 'jar', 'pot', 'urn', 'vessel', 'amphora', 'bottle', 'pitcher', 'jug'], ['cup', 'mug', 'teapot', 'tea', 'kettle', 'bowl', 'goblet', 'dish', 'plate'], ['chair', 'armchair', 'stool', 'seat', 'sofa', 'ottoman', 'bench'], ['lamp', 'lantern', 'light', 'chandelier', 'candleholder', 'bulb'], ['camera', 'lens'], ['clock', 'watch'], ['boot', 'shoe', 'sneaker', 'trainer'], ['table', 'desk', 'nightstand', 'console'], ['speaker', 'boombox', 'radio', 'cassette']];
const famOf = (w) => FAMILIES.findIndex((f) => f.includes(w));
export function headNoun(subject) {
  const ws = String(subject || '').toLowerCase().replace(/[^a-z\s-]/g, ' ').split(/\s+/).filter((w) => w && !STOP.has(w)).map(sing);
  return ws[ws.length - 1] || '';
}
export function modelFit(subject, cand) {
  const noun = headNoun(subject); if (!noun) return { fit: 'none', why: 'no subject noun' };
  const hay = `${cand.title || ''} ${cand.id || ''} ${(cand.tags || []).join(' ')}`.toLowerCase().replace(/[_-]/g, ' ').split(/\s+/).map(sing);
  if (hay.includes(noun)) return { fit: 'exact', why: `"${noun}" is the model's own kind` };
  const f = famOf(noun);
  if (f >= 0) { const m = hay.find((w) => famOf(w) === f); if (m) return { fit: 'closest', why: `"${m}" is the closest real object to "${noun}" (same family); frame it honestly, name it as the stand-in` }; }
  return { fit: 'none', why: `no model of a "${noun}"` };
}

// The preset's source inlined into a page's module script (pages opened from file:// cannot import a sibling
// module: Chrome blocks it as a cross-origin request). Its three.js imports resolve through the importmap.
export const presetInline = (src = readFileSync(PRESET, 'utf8')) => src.replace(/^export (const|function|async function) /gm, '$1 ');
export function stageHtml({ model, urlMap = null, hdri = DEFAULT_HDRI.url, ground = '#ece8e1', title = 'Product stage', credits = [], options = {}, preset = 'inline' }) {
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const cfg = JSON.stringify({ model, urlMap, hdri, ...options });
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<script type="importmap">{ "imports": { "three": "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.min.js", "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/" } }</script>
<style>
  html,body{margin:0;height:100%;background:${ground}}
  /* the studio sweep: the page's own ground, a soft falloff behind the object */
  .stage{position:relative;height:100svh;min-height:420px;background:radial-gradient(120% 90% at 50% 38%, color-mix(in oklab, ${ground} 92%, white) 0%, ${ground} 55%, color-mix(in oklab, ${ground} 88%, black) 100%)}
  .credit{position:absolute;left:16px;bottom:12px;font:12px/1.4 system-ui,sans-serif;color:color-mix(in oklab, ${ground} 45%, black)}
</style></head>
<body>
${credits.map((c) => `<!-- ${String(c).replace(/--/g, '—')} -->`).join('\n')}
<div class="stage" data-stage></div>
<p class="credit">${credits.map(esc).join(' · ')}</p>
<script type="module">
${preset === 'inline' ? presetInline() : `  import { mountStage } from '${preset}';`}
  mountStage(document.querySelector('[data-stage]'), ${cfg});
</script>
</body></html>
`;
}

export function writeStage(out, { module = false, ...opts } = {}) {
  const dir = dirname(resolve(out)); mkdirSync(dir, { recursive: true });
  if (module) copyFileSync(PRESET, join(dir, 'product-stage.js'));
  writeFileSync(resolve(out), stageHtml({ ...opts, preset: module ? './product-stage.js' : 'inline' }));
  return { page: resolve(out), preset: module ? join(dir, 'product-stage.js') : null };
}

// Round 10: the scroll scrub on 3D pages was slow and flaky (3 sizes × 16 samples, each re-rendering WebGL,
// run in parallel with other Chromes). A WebGL page now gets a reduced scrub and runs alone in gates.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { scrubPlan, scrubScroll, SIZES } from '../scripts/lib/scroll.mjs';
import { usesWebGL, planGates } from '../scripts/lib/commands/gates.mjs';

test('scrubPlan: WebGL → 10 samples at desktop and phone; --fast → 8; explicit choices keep the full scrub', () => {
  const full = scrubPlan({}); assert.equal(full.samples, 16); assert.equal(full.sizes.length, 3); assert.equal(full.reduced, null);
  const gl = scrubPlan({ gl: true }); assert.equal(gl.samples, 10); assert.deepEqual(gl.sizes.map((s) => s.name), ['desktop', 'phone']); assert.match(gl.reduced, /WebGL/);
  assert.equal(scrubPlan({ gl: true, auto: false }).reduced, null);
  assert.equal(scrubPlan({ fast: true }).samples, 8);
  assert.deepEqual(scrubPlan({ gl: true, sizes: SIZES.filter((s) => s.name === 'laptop') }).sizes.map((s) => s.name), ['laptop']);
});

test('gates: a page that uses WebGL is spotted statically and its scroll gate runs alone', () => {
  const d = mkdtempSync(join(tmpdir(), 'gl-'));
  writeFileSync(join(d, 'a.html'), '<canvas></canvas><script src="app.js"></script>'); writeFileSync(join(d, 'app.js'), "const r = new THREE.WebGLRenderer();");
  writeFileSync(join(d, 'b.html'), '<p>plain</p>');
  assert.equal(usesWebGL(join(d, 'a.html')), true); assert.equal(usesWebGL(join(d, 'b.html')), false);
  const plan = planGates('new', { file: 'a.html', type: 'landing', out: d, gl: true });
  assert.equal(plan.find((g) => g.name === 'scroll').serial, true);
  assert.equal(planGates('new', { file: 'a.html', type: 'landing', out: d }).find((g) => g.name === 'scroll').serial, false);
});

test('scroll: a WebGL page is detected while scrubbing and reduced', { timeout: 90000 }, async () => {
  const r = await scrubScroll(new URL('./fixtures/scroll/webgl.html', import.meta.url).pathname, { samples: 4 });
  assert.equal(r.gl, true); assert.match(r.reduced, /WebGL page: 4 samples at desktop and phone/);
  assert.deepEqual(r.views.map((v) => v.size), ['desktop', 'phone']); assert.equal(r.findings.length, 0);
});

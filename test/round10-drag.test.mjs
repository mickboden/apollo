// Round 10: judges could not test sliders, before/after handles or 3D orbit: judge-look --do had no drag.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { launch, sleep } from '../scripts/lib/cdp.mjs';
import { dragPath, dragStep } from '../evals/judge-look.mjs';

test('dragPath: start, evenly spaced steps, end', () => {
  const p = dragPath({ x: 0, y: 10 }, { x: 120, y: 10 }, 12);
  assert.equal(p.length, 13); assert.deepEqual(p[0], { x: 0, y: 10 }); assert.deepEqual(p[6], { x: 60, y: 10 }); assert.deepEqual(p[12], { x: 120, y: 10 });
});

test('judge-look drag: mouse at desktop and touch at phone move a pointer-driven slider', { timeout: 60000 }, async () => {
  const b = await launch();
  try {
    const url = new URL('./fixtures/judge/drag.html', import.meta.url).href;
    const page = await b.newPage();
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 768, deviceScaleFactor: 1, mobile: false });
    await page.goto(url);
    const cap = await dragStep(page, ['css:#knob', [200, 0]]);
    assert.match(cap, /^drag div/);
    assert.match(await page.eval('document.getElementById("out").textContent'), /^200 mouse$/);
    assert.match(await dragStep(page, ['css:#nope', [10, 0]]), /NOT FOUND/);
    const phone = await b.newPage();
    await phone.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await phone.send('Emulation.setTouchEmulationEnabled', { enabled: true });
    await phone.goto(url); await sleep(100);
    await dragStep(phone, ['css:#knob', [120, 0]], { touch: true });
    assert.match(await phone.eval('document.getElementById("out").textContent'), /^120 touch$/);
  } finally { await b.close(); }
});

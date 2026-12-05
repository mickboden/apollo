import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultOut } from '../scripts/lib/outdir.mjs';

test('defaultOut: --out wins, then APOLLO_OUT_DIR, then --project, then ./.apollo', () => {
  assert.equal(defaultOut('scroll', { out: 'x', project: 'p', env: { APOLLO_OUT_DIR: '/s' } }), 'x');
  assert.match(defaultOut('scroll', { project: 'p', env: { APOLLO_OUT_DIR: '/s' } }), /^\/s\/scroll\//);
  assert.match(defaultOut('render', { project: 'p', env: {} }), /^p\/\.apollo\/render\//);
  assert.match(defaultOut('flow', { env: {} }), /^\.apollo\/flow\//);
});

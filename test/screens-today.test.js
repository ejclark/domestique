// Today's screens against the screen checks (tools/layout/screen-checks.mjs, ADR 0069): no new fault in distance or
// movement. Only with SCREENS=1 (nightly): in the release gate it pushed the tests past their five minutes (Dec 23).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, screens } from '../tools/layout/screen-checks.mjs';
import { findChrome } from '../tools/e2e/run.mjs';

test("today's screens: no new fault in distance or movement", { skip: !process.env.SCREENS ? 'set SCREENS=1 to run it' : findChrome() ? false : 'no Chrome on this machine' }, async () => {
  const r = await screens();
  for (const x of r.results) assert.deepEqual(fresh(x), [], x.id);
});

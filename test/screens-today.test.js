// Today's screens against the screen checks (tools/layout/screen-checks.mjs, ADR 0069): no new fault in distance or
// movement. The release check runs it on a machine of its own, SCREENS=1 (deploy.yml, job faults): beside the other tests it took them past five minutes (Dec 23).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, screens } from '../tools/layout/screen-checks.mjs';

test("today's screens: no new fault in distance or movement", { skip: !process.env.SCREENS ? 'set SCREENS=1 to run it' : false }, async () => {
  const r = await screens();
  assert.ok(r.results, r.skipped); // asked for and not run is a failure
  for (const x of r.results) assert.deepEqual(fresh(x), [], x.id);
});

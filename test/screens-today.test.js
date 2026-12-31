// Today's screens against the screen checks (tools/layout/screen-checks.mjs, ADR 0069): no new fault in distance or
// movement. The release check runs it on a machine of its own, SCREENS=1 (deploy.yml, job faults): beside the other tests it took them past five minutes (Dec 23).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mainNames } from '../tools/pieces/names.mjs';
import { plant } from '../tools/pieces/plants.mjs';
import { fresh, screens } from '../tools/layout/screen-checks.mjs';

test("today's screens: no new fault in distance or movement, and no piece nobody accounted for", { skip: !process.env.SCREENS ? 'set SCREENS=1 to run it' : false }, async () => {
  const r = await screens();
  assert.ok(r.results, r.skipped); // asked for and not run is a failure
  for (const x of r.results) assert.deepEqual(fresh(x), [], x.id);
  assert.deepEqual(r.pieces.judge().stops, []); // every piece on them is one we know of (tools/pieces, ADR 0135)
});

test('a piece planted on the front door is seen, and other words on it are let through', { skip: !process.env.SCREENS ? 'set SCREENS=1 to run it' : false }, async () => {
  const r = await plant({ main: mainNames(new URL('../', import.meta.url).pathname), pages: ['index.html'] });
  assert.deepEqual([r.missed, r.wolf], [[], []]);
  assert.ok(r.seen >= 6 && r.quiet >= 3, JSON.stringify(r));
});

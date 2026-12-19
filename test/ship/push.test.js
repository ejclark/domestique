/** The shared push (tools/ci/push.mjs): untracked code blocks a push; a moved main retries. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { untrackedCode, movedOn } from '../../tools/ci/push.mjs';

test('untracked code files are caught; notes and data are not', () => {
  const listing = 'src/gauge-dial.js\nstrength.css\ndocs/notes.md\nmetrics/x.json\nscratch.txt\ntools/parts/catalog.mjs\n';
  assert.deepEqual(untrackedCode(listing), ['src/gauge-dial.js', 'strength.css', 'tools/parts/catalog.mjs']);
  assert.deepEqual(untrackedCode(''), []);
});

test('a rejected push because main moved is retried, other errors are not', () => {
  assert.equal(movedOn(' ! [rejected]        HEAD -> main (fetch first)'), true);
  assert.equal(movedOn('Permission denied'), false);
});

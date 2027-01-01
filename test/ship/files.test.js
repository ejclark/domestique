/** Our files for the checks that go over them (tools/ci/files.mts): the ones that are there, and never none. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { files } from '../../tools/ci/files.mjs';

test('it names our files from the top of the repo, those left out left out', () => {
  const kit = files(/^src\/kit\/.*\.ts$/, /press/);
  assert.ok(kit.includes('src/kit/open/open.js') && !kit.includes('src/kit/press/button.js'), kit.join());
});

test('a check can not pass on nothing: an old ending, a folder that moved, all left out', () => {
  for (const [which, but] of [[/^src\/.*\.jsx$/], [/^source\//], [/^src\//, /./]]) assert.throws(() => files(which, but), /would pass on nothing/);
});

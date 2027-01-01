/** ADR 0155: what is asked before a commit is small, and it is the right part. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { saysWhy, touched } from '../../tools/ci/quick.mts';

const files = new Map([
  ['test/day.test.ts', "import { localDay } from '../src/day.ts';"],
  ['test/strength/lazy.test.ts', "const d = await import('../../src/day.ts');"],
  ['test/strength/far.test.ts', "import { main } from '../../src/app.ts';"],
  ['test/kit/press.test.ts', "readdirSync('src')"],
  ['test/strength/slow.test.ts', "readdirSync('src')"],
]);
test('the tests that import a changed file run, and with a script of the app those that read them all', () => {
  assert.deepEqual(touched(['src/day.ts'], files).sort(), ['test/day.test.ts', 'test/kit/press.test.ts', 'test/strength/lazy.test.ts']);
  assert.deepEqual(touched(['tools/x.mts'], files), []);
  assert.deepEqual(touched(['test/strength/far.test.ts'], files), ['test/strength/far.test.ts']);
});
test('a commit is asked about, and only a commit', () => {
  const hooks = JSON.parse(readFileSync(new URL('../../.claude/agents/hooks/hooks.json', import.meta.url), 'utf8')).hooks;
  assert.deepEqual(hooks.PreToolUse.map((h) => [h.matcher, h.hooks[0].if]), [['Bash', 'Bash(git commit *)']]);
});
test('a commit that says what and not why is asked for it; one with a body, a mend or another command is not', () => {
  assert.equal(saysWhy('git add -A && git commit -qm "Count the walk again"'), false);
  for (const c of ['git commit -m "Count" -m "It was two seconds short."', 'git commit -F msg', 'git commit --amend --no-edit', "git commit -m \"$(cat <<'E'\nCount\n\nIt was short.\nE\n)\"", 'git log --oneline', 'git commit']) assert.ok(saysWhy(c), c);
});

/** ADR 0155: what is asked before a commit is small, and it is the right part. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { saysWhy, touched } from '../../tools/ci/quick.mjs';

const files = new Map([
  ['test/day.test.js', "import { localDay } from '../src/day.js';"],
  ['test/strength/lazy.test.js', "const d = await import('../../src/day.js');"],
  ['test/strength/far.test.js', "import { main } from '../../src/app.js';"],
  ['test/kit/press.test.js', "readdirSync('src')"],
  ['test/strength/slow.test.js', "readdirSync('src')"],
]);
test('the tests that import a changed file run, and with a script of the app those that read them all', () => {
  assert.deepEqual(touched(['src/day.js'], files).sort(), ['test/day.test.js', 'test/kit/press.test.js', 'test/strength/lazy.test.js']);
  assert.deepEqual(touched(['tools/x.mjs'], files), []);
  assert.deepEqual(touched(['test/strength/far.test.js'], files), ['test/strength/far.test.js']);
});
test('a commit is asked about, and only a commit', () => {
  const hooks = JSON.parse(readFileSync(new URL('../../.claude/agents/hooks/hooks.json', import.meta.url), 'utf8')).hooks;
  assert.deepEqual(hooks.PreToolUse.map((h) => [h.matcher, h.hooks[0].if]), [['Bash', 'Bash(git commit *)']]);
});
test('a commit that says what and not why is asked for it; one with a body, a mend or another command is not', () => {
  assert.equal(saysWhy('git add -A && git commit -qm "Count the walk again"'), false);
  for (const c of ['git commit -m "Count" -m "It was two seconds short."', 'git commit -F msg', 'git commit --amend --no-edit', "git commit -m \"$(cat <<'E'\nCount\n\nIt was short.\nE\n)\"", 'git log --oneline', 'git commit']) assert.ok(saysWhy(c), c);
});
test('the hook speaks up at a commit in this repo and lets every other command through', () => {
  const repo = mkdtempSync(join(tmpdir(), 'hook-')), hook = fileURLToPath(new URL('../../.claude/agents/hooks/review.mjs', import.meta.url));
  try {
    execFileSync('git', ['init', '-q', repo]); execFileSync('git', ['-C', repo, 'remote', 'add', 'origin', 'https://github.com/ejclark/domestique']);
    mkdirSync(join(repo, 'tools/coach'), { recursive: true }); writeFileSync(join(repo, 'tools/coach/ratchet.mjs'), '');
    writeFileSync(join(repo, 'a.js'), ''); writeFileSync(join(repo, 'package.json'), '{"scripts":{"quick":"exit 1","review":"exit 1"}}');
    const asks = (command        ) => spawnSync(process.execPath, [hook], { input: JSON.stringify({ cwd: repo, hook_event_name: 'PreToolUse', tool_input: { command } }) }).status === 2;
    for (const c of ['git commit -m x', 'git add -A && git commit -qm "x"', `cd ${repo} && git commit -m x`, `git -C ${repo} commit -m x`]) assert.ok(asks(c), c);
    for (const c of ['echo "$(sed -n 1p a.ts)"', 'git log --oneline; echo commit', 'cd /tmp/other && git commit -m x', 'git -C /tmp/other commit -m x']) assert.ok(!asks(c), c);
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

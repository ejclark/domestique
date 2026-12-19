/** Which build the auto-revert and tools/rollback.sh put back live. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { greenBuilds } from '../../tools/rollback/last-green.mjs';

const run = (sha, at, over = {}) => ({ head_sha: sha, created_at: at, conclusion: 'success', event: 'push', head_branch: 'main', ...over });

test('the newest green push run on main wins, skipping the build being reverted', () => {
  const runs = [run('aaa1111', '2026-12-19T10:00:00Z'), run('bbb2222', '2026-12-19T11:00:00Z'), run('ccc3333', '2026-12-19T12:00:00Z', { conclusion: 'failure' })];
  assert.equal(greenBuilds(runs, ['bbb2222'])[0].sha, 'aaa1111');
  assert.equal(greenBuilds(runs)[0].sha, 'bbb2222');
});

test('rollback runs, branches and cancelled runs are never green builds', () => {
  const runs = [run('ddd', '2026-12-19T13:00:00Z', { event: 'workflow_dispatch' }), run('eee', '2026-12-19T13:00:00Z', { head_branch: 'x' }), run('fff', '2026-12-19T13:00:00Z', { conclusion: 'cancelled' }), run('ggg', '2026-12-19T09:00:00Z')];
  assert.deepEqual(greenBuilds(runs).map((b) => b.sha), ['ggg']);
});

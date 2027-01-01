/** A merge whose very files passed `test` in the pull request isn't tested a second time before it ships (ADR 0126). Anything else is. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tested } from '../../tools/ci/tested.mjs';

const same = { merge: 'aaa', head: 'aaa' };
const check = (conclusion = 'success', more = {}) => ({ name: 'test', app: 'github-actions', conclusion, at: '2026-12-30T00:00:00Z', ...more });

test('Q: The pull request passed with these very files. Does its release wait for the same tests again?', () => {
  assert.equal(tested({ trees: same, checks: [check()] }).tested, true);
  assert.equal(tested({ trees: same, checks: [check(), check()] }).tested, true, 'tested twice, as a draft and as a release');
});

test('Q: What still gets every test before it goes live? All that is not certain', () => {
  const no = (o) => assert.equal(tested({ trees: same, checks: [check()], ...o }).tested, false, JSON.stringify(o));
  no({ trees: { merge: 'aaa', head: 'bbb' } }); // two changes that never met before the merge
  no({ trees: { merge: 'aaa' } }); // a push without a pull request
  no({ checks: [] });
  for (const c of ['failure', 'cancelled', 'skipped', 'timed_out', null]) { no({ checks: [check(c)] }); no({ checks: [check(), check(c)] }); }
  no({ checks: [check('success', { name: 'held, something is owed' })] }); // nobody has read the page (ADR 0110)
  no({ checks: [check('success', { app: 'someone-else' })] });
});

test('on GitHub: it looks on main only, after a push, at the merge with its pull request beside it; and what the tests are made of is not touched', () => {
  const yml = readFileSync(new URL('../../.github/workflows/deploy.yml', import.meta.url), 'utf8');
  const job = yml.match(/^  same:\n((?:    .*\n|\n)+)/m)[1];
  const looks = (event_name, ref = 'refs/heads/main') => Boolean(new Function('github', `return ${job.match(/^    if: \$\{\{ (.*) \}\}$/m)[1]}`)({ event_name, ref }));
  assert.deepEqual([looks('push'), looks('workflow_dispatch'), looks('pull_request', 'refs/pull/1/merge')], [true, false, false], 'a run by hand tests everything');
  assert.match(job, /fetch-depth: 2/);
  assert.doesNotMatch(job, /continue-on-error/);
});

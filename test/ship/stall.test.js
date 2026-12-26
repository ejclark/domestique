/** Deploy stall watch (tools/ci/stall.mjs): an undeployed site change older than the limit fails the watch. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sitting, stalled } from '../../tools/ci/stall.mjs';

const now = new Date('2026-12-19T21:00:00Z');
const commit = (sha, at) => ({ sha, commit: { committer: { date: at } } });
const cmp = (files, at = '2026-12-19T20:00:00Z') => ({ status: 'ahead', files: files.map((filename) => ({ filename })), commits: [commit('aef0451aaaa', at)] });
const base = { live: 'abc1234', lastRun: { display_title: 'Add a thing' }, now, limitMin: 30 };

test('a site change undeployed past the limit is a stall', () => {
  const r = stalled({ ...base, cmp: cmp(['src/app.js']) });
  assert.equal(r.stalled, true);
  assert.equal(r.minutes, 60);
  assert.match(r.reason, /aef0451/);
});

test('within the limit, docs-only, or live at head is not a stall', () => {
  assert.equal(stalled({ ...base, cmp: cmp(['src/app.js'], '2026-12-19T20:45:00Z') }).stalled, false);
  assert.equal(stalled({ ...base, cmp: cmp(['docs/loop.md', 'metrics/ci.jsonl']) }).stalled, false);
  assert.equal(stalled({ ...base, cmp: { status: 'identical', files: [], commits: [] } }).stalled, false);
});

test('a deliberate rollback holds main back without alerting', () => {
  const r = stalled({ ...base, cmp: cmp(['src/app.js']), lastRun: { display_title: 'rollback to 1a2b3c4' } });
  assert.equal(r.stalled, false);
  assert.match(r.reason, /rollback/);
});

test('an unreadable live site or failed compare never raises a false alarm', () => {
  assert.equal(stalled({ ...base, live: null, cmp: null }).stalled, false);
  assert.equal(stalled({ ...base, cmp: null }).stalled, false);
});

test('a merged branch counts from its merge, not from its old commits; waiting merges count from the oldest', () => {
  const c = (sha, at, ...parents) => ({ ...commit(sha, at), parents: parents.map((p) => ({ sha: p })) });
  const files = [{ filename: 'src/app.js' }];
  const old = [c('branch1', '2026-12-18T09:00:00Z', 'abc1234'), c('branch2', '2026-12-18T10:00:00Z', 'branch1')];
  const merge = c('merge01', '2026-12-19T20:59:00Z', 'abc1234', 'branch2');
  const fresh = stalled({ ...base, cmp: { status: 'ahead', files, commits: [...old, merge] } });
  assert.equal(fresh.stalled, false);
  assert.equal(fresh.minutes, 1);
  const waiting = c('merge00', '2026-12-19T20:20:00Z', 'abc1234', 'branch2');
  const late = stalled({ ...base, cmp: { status: 'ahead', files, commits: [...old, waiting, c('merge02', '2026-12-19T20:59:00Z', 'merge00', 'other')] } });
  assert.equal(late.stalled, true);
  assert.equal(late.minutes, 40);
});

test('a ready pull request that has sat past the limit is named; drafts, fresh ones and strangers\' are not', () => {
  const pr = (number, over = {}) => ({ number, draft: false, updated_at: '2026-12-19T20:15:00Z', head: { repo: { full_name: 'o/r' } }, base: { repo: { full_name: 'o/r' } }, ...over });
  const prs = [pr(1), pr(2, { draft: true }), pr(3, { updated_at: '2026-12-19T20:45:00Z' }), pr(4, { head: { repo: { full_name: 'x/r' } } }), pr(5, { head: { repo: null } })];
  assert.deepEqual(sitting(prs, now, 30), [{ number: 1, minutes: 45 }]);
  assert.deepEqual(sitting(null, now, 30), [], 'a list that could not be read raises no alarm');
});

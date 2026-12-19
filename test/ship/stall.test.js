/** Deploy stall watch (tools/ci/stall.mjs): an undeployed site change older than the limit fails the watch. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stalled } from '../../tools/ci/stall.mjs';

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

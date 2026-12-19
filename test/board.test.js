import test from 'node:test';
import assert from 'node:assert/strict';
import { wantedStatus, pickOption, issueRefs } from '../tools/board/map.mjs';

const opts = [{ id: 'a', name: 'Todo' }, { id: 'b', name: 'In Progress' }, { id: 'c', name: 'Done' }];

test('issue events map to board columns', () => {
  assert.equal(wantedStatus('issues', { action: 'opened' }), 'todo');
  assert.equal(wantedStatus('issues', { action: 'reopened' }), 'todo');
  assert.equal(wantedStatus('issues', { action: 'assigned' }), 'doing');
  assert.equal(wantedStatus('issues', { action: 'closed', issue: { state_reason: 'completed' } }), 'done');
  assert.equal(wantedStatus('issues', { action: 'closed', issue: { state_reason: 'not_planned' } }), null);
  assert.equal(wantedStatus('issues', { action: 'edited' }), null);
});

test('pull request events map to board columns', () => {
  assert.equal(wantedStatus('pull_request', { action: 'opened', pull_request: { draft: true } }), 'doing');
  assert.equal(wantedStatus('pull_request', { action: 'opened', pull_request: { draft: false } }), 'review');
  assert.equal(wantedStatus('pull_request', { action: 'ready_for_review', pull_request: {} }), 'review');
  assert.equal(wantedStatus('pull_request', { action: 'closed', pull_request: { merged: true } }), 'done');
  assert.equal(wantedStatus('pull_request', { action: 'closed', pull_request: { merged: false } }), null);
});

test('options match by meaning, review falls back to in progress', () => {
  assert.equal(pickOption(opts, 'todo').id, 'a');
  assert.equal(pickOption(opts, 'doing').id, 'b');
  assert.equal(pickOption(opts, 'review').id, 'b');
  assert.equal(pickOption([...opts, { id: 'r', name: 'In review' }], 'review').id, 'r');
  assert.equal(pickOption([{ id: 'x', name: 'Icebox' }], 'done'), null);
});

test('issue refs come from #n, not from colours or paths', () => {
  assert.deepEqual(issueRefs('Fixes #12 and refs #3'), [12, 3]);
  assert.deepEqual(issueRefs('colour #fff and a/b#4 and &#38;'), []);
  assert.deepEqual(issueRefs(null), []);
});

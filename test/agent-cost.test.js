/** The agent cost ledger (tools/metrics/agent-cost.mjs, metrics/agent-cost.jsonl): one row per agent run or batch. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { costRow, totals, valid, KINDS } from '../tools/metrics/agent-cost.mjs';

const NOW = new Date('2026-12-20T05:00:00Z');

test('a row needs a known kind and whole positive tokens; the rest is optional', () => {
  assert.deepEqual(KINDS, ['builder', 'rider', 'judge', 'reviewer', 'expert']);
  assert.deepEqual(costRow({ kind: 'builder', tokens: '291808' }, NOW), { at: '2026-12-20T05:00:00.000Z', kind: 'builder', agents: 1, tokens: 291808 });
  assert.deepEqual(
    costRow({ kind: 'rider', tokens: '490665', agents: '3', name: 'f60 re-test', sha: 'd6218f1', task: 'F-60 blind re-test', ms: '61000', at: '2026-12-20' }, NOW),
    { at: '2026-12-20', kind: 'rider', agents: 3, tokens: 490665, name: 'f60 re-test', sha: 'd6218f1', task: 'F-60 blind re-test', ms: 61000 },
  );
  assert.throws(() => costRow({ kind: 'coach', tokens: '5' }, NOW), /--kind/);
  assert.throws(() => costRow({ kind: 'builder', tokens: '0' }, NOW), /--tokens/);
  assert.throws(() => costRow({ kind: 'builder', tokens: '1.5' }, NOW), /--tokens/);
  assert.throws(() => costRow({ kind: 'builder', tokens: '9', agents: '0' }, NOW), /--agents/);
  assert.throws(() => costRow({ kind: 'builder', tokens: '9', sha: 'nope' }, NOW), /--sha/);
  assert.throws(() => costRow({ kind: 'builder', tokens: '9', ms: '-1' }, NOW), /--ms/);
  assert.throws(() => costRow({ kind: 'builder', tokens: '9', at: 'yesterday' }, NOW), /--at/);
});

test('totals per kind: agents and tokens summed', () => {
  const rows = [costRow({ kind: 'builder', tokens: '10' }, NOW), costRow({ kind: 'builder', tokens: '20' }, NOW), costRow({ kind: 'rider', tokens: '90', agents: '3' }, NOW)];
  assert.deepEqual(totals(rows), [{ kind: 'builder', rows: 2, agents: 2, tokens: 30 }, { kind: 'rider', rows: 1, agents: 3, tokens: 90 }]);
});

test('every row in metrics/agent-cost.jsonl fits the schema (append-only, union-merged)', () => {
  const text = readFileSync(new URL('../metrics/agent-cost.jsonl', import.meta.url), 'utf8');
  assert.ok(text.endsWith('\n'));
  const rows = text.split('\n').filter(Boolean).map((l) => JSON.parse(l));
  assert.ok(rows.length >= 14, 'seeded with the Dec 20 agents');
  for (const r of rows) assert.equal(valid(r), true, JSON.stringify(r));
  const attrs = readFileSync(new URL('../.gitattributes', import.meta.url), 'utf8');
  assert.match(attrs, /^metrics\/\*\.jsonl merge=union$/m);
});

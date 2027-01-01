/**
 * Repo hygiene the push and CI both enforce (ADR 0019): no merge-conflict
 * markers in any tracked text file, and every metrics/*.jsonl row parses.
 * A conflict marker in a ledger passed every other test on Dec 19.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { conflictLines, badJsonl } from '../../tools/ci/push.mts';
import { files } from '../../tools/ci/files.mts';

const ROOT = new URL('../../', import.meta.url);
const TEXT = /\.(m?[jt]s|cjs|css|html|json|jsonl|md|csv|yml|yaml|sh|txt|svg|webmanifest)$/;

test('the hygiene checks catch markers and broken rows', () => {
  const m = '<'.repeat(7);
  assert.deepEqual(conflictLines(`a\n${m} HEAD\nb\n${'='.repeat(7)}\nc\n${'>'.repeat(7)} 4ee49c4\n`), [2, 4, 6]);
  assert.deepEqual(conflictLines('# Title\n=======\ntext\n'), [], 'a setext heading alone is not a conflict');
  assert.deepEqual(badJsonl('{"a":1}\n\n{"b":\n'), [3]);
});

test('no tracked text file holds merge-conflict markers', () => {
  const hits = files(TEXT).flatMap((f) => { try { return conflictLines(readFileSync(new URL(f, ROOT), 'utf8')).map((n) => `${f}:${n}`); } catch { return []; } });
  assert.deepEqual(hits, []);
});

test('every metrics ledger row parses as JSON', () => {
  const bad = files(/^metrics\/[^/]*\.jsonl$/).flatMap((f) => badJsonl(readFileSync(new URL(f, ROOT), 'utf8')).map((n) => `${f}:${n}`));
  assert.deepEqual(bad, []);
});

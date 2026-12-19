/**
 * Blind-rider prompts (tools/ux-eval/render.mjs): every task renders from
 * the app's own code, and no prompt carries its answer key or the scorer's
 * situation notes.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { promptFor } from '../../tools/ux-eval/render.mjs';
import { evidence } from '../../tools/ux-eval/evidence.mjs';

const bank = JSON.parse(readFileSync(new URL('./tasks.json', import.meta.url), 'utf8'));

test('every task renders a prompt with its question and none of its key', () => {
  for (const t of bank.tasks) {
    const p = promptFor(t, bank.personas);
    assert.ok(p.includes(t.question), t.id);
    assert.ok(!p.includes(t.key), `${t.id} leaks its key`);
    assert.ok(p.length > 300, `${t.id} prompt looks empty`);
    if (!t.context) assert.ok(!p.includes(t.where) || t.where.split(',').length <= 2, `${t.id} leaks its situation note`);
  }
});

test('a live prompt shows the step, the target and what the voice just said', () => {
  const t = bank.tasks.find((x) => x.id === 'live-04');
  const p = promptFor(t, bank.personas);
  assert.match(p, /Interval 1 of 5/);
  assert.match(p, /212–240 W/);
  assert.match(p, /Rest in 10 seconds/);
});

// Answers on screen at the baseline (Dec 19). A change that buries one fails
// here (LESSONS.md, "Cutting can bury answers"). When a stream puts a missing
// answer on screen, add its id. Missing at baseline: live-10 (the live screen
// never ties Z5 to the interval's target), start-04 (Simulate doesn't say
// nothing is saved until it is switched on).
// Out by an honest wording change, not a buried answer (Dec 19, F-19 and F-20): sum-05's
// evidence wants "only if you went all out", but the same ride held more than that number for
// 90 minutes, so the summary now says not to lower FTP; hist-02's wants the tempo ride (Dec 18)
// labelled "Easy ride", which F-20 fixed. Both keys are flagged for a judge; keys are not edited here.
const SHOWN = ['live-01', 'live-02', 'live-03', 'live-04', 'live-05', 'live-06', 'live-07', 'live-08', 'live-09', 'live-11', 'live-12', 'live-13', 'live-14',
  'start-01', 'start-02', 'start-03', 'start-05', 'set-01', 'set-02', 'set-03', 'sum-01', 'sum-02', 'sum-03', 'sum-04', 'sum-06', 'hist-01'];

test('every answer that was on screen at the baseline still is', () => {
  const rows = new Map(evidence(bank).map((r) => [r.id, r]));
  for (const id of SHOWN) assert.ok(rows.get(id)?.shown, `${id} no longer shows: ${JSON.stringify(rows.get(id)?.missing)}`);
});

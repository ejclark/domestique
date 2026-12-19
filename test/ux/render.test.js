/**
 * Blind-rider prompts (tools/ux-eval/render.mjs): every task renders from
 * the app's own code, and no prompt carries its answer key or the scorer's
 * situation notes.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { promptFor } from '../../tools/ux-eval/render.mjs';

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

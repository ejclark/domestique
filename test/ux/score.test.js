/**
 * The blind-rider scorer (tools/ux-eval/score.mjs) and the frozen task bank
 * it grades against: a key must accept a right answer, refuse a wrong one,
 * and every task must render a prompt that never shows its key.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { grade, scoreRound, csvLines, CSV_HEADER } from '../../tools/ux-eval/score.mjs';

const bank = JSON.parse(readFileSync(new URL('./tasks.json', import.meta.url), 'utf8'));
const task = { id: 't', persona: 'new', area: 'live', must: [['on target', 'yes'], ['keep', 'hold']], mustNot: ['push harder'] };

test('an answer passes only when every must group has a match', () => {
  assert.equal(grade(task, 'Yes, keep holding 212-240 W').pass, true);
  assert.equal(grade(task, 'ON TARGET, HOLD it').pass, true); // case doesn't matter
  const g = grade(task, 'Yes, you are fine');
  assert.equal(g.pass, false);
  assert.deepEqual(g.missing, [['keep', 'hold']]);
});

test('a forbidden phrase fails an otherwise right answer', () => {
  const g = grade(task, 'Yes on target, keep going but push harder');
  assert.equal(g.pass, false);
  assert.deepEqual(g.forbidden, ['push harder']);
});

test('an empty or missing answer fails', () => {
  assert.equal(grade({ must: [] }, '').pass, false);
  assert.equal(grade({ must: [] }, undefined).pass, false);
});

test('a round adds up success and ease; an unanswered task is a fail with no ease', () => {
  const tasks = [task, { ...task, id: 'u' }, { ...task, id: 'v' }];
  const r = scoreRound(tasks, [{ id: 't', answer: 'yes, hold', ease: 7 }, { id: 'u', answer: 'no idea', ease: 2 }]);
  assert.equal(r.successPct, 33);
  assert.equal(r.ease, 4.5);
  assert.deepEqual(r.rows.map((x) => [x.task, x.pass, x.ease]), [['t', true, 7], ['u', false, 2], ['v', false, null]]);
  assert.deepEqual(csvLines(r.rows, '2026-12-19', 'abc1234'), ['2026-12-19,abc1234,t,new,1,7,blind', '2026-12-19,abc1234,u,new,0,2,blind', '2026-12-19,abc1234,v,new,0,,blind']);
  assert.equal(CSV_HEADER, 'date,commit,task,persona,pass,ease,method');
  assert.deepEqual(csvLines(r.rows.slice(0, 1), 'd', 'c', 'screen'), ['d,c,t,new,1,7,screen']);
});

test('ease is clamped to the 1 to 7 scale', () => {
  const r = scoreRound([task], [{ id: 't', answer: 'yes hold', ease: 9 }]);
  assert.equal(r.rows[0].ease, 7);
});

test('the bank: unique ids, known personas and screens, keys that compile', () => {
  const ids = bank.tasks.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.length >= 20 && ids.length <= 40);
  for (const t of bank.tasks) {
    assert.ok(bank.personas[t.persona], `${t.id} persona`);
    assert.ok(['live', 'start', 'settings', 'summary', 'history'].includes(t.screen), `${t.id} screen`);
    assert.ok(t.question && t.key && t.must?.length, `${t.id} needs a question, key and must`);
    assert.ok(t.evidence?.length, `${t.id} needs evidence`);
    for (const re of [...t.must.flat(), ...(t.mustNot ?? []), ...t.evidence.flat()]) new RegExp(re, 'i');
  }
});

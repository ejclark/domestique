/**
 * Expert-mode riders (render.mjs --mode expert) name friction with a
 * Nielsen heuristic and severity; score.mjs must ignore it for pass and
 * ease, and friction.mjs must rank it across riders, worst first.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { promptFor, batchHead, HEURISTICS } from '../../tools/ux-eval/render.mjs';
import { scoreRound } from '../../tools/ux-eval/score.mjs';
import { aggregate, heuristicOf, table } from '../../tools/ux-eval/friction.mjs';

const bank = JSON.parse(readFileSync(new URL('./tasks.json', import.meta.url), 'utf8'));

test('an expert prompt teaches the heuristics and severity scale and asks for a friction list', () => {
  const t = bank.tasks[0];
  const p = promptFor(t, bank.personas, { mode: 'expert' });
  assert.equal(HEURISTICS.length, 10);
  for (const h of HEURISTICS) assert.ok(p.includes(h), h);
  assert.match(p, /4 catastrophe/);
  assert.match(p, /"friction"/);
  assert.ok(!p.includes(t.key));
  assert.doesNotMatch(promptFor(t, bank.personas), /friction/i, 'plain mode unchanged');
  assert.match(batchHead({ mode: 'expert', riders: true }), /"persona".*"friction": \[\{"heuristic"/);
});

test('score ignores friction: same pass and ease with or without it', () => {
  const task = { id: 't', persona: 'owner', must: [['yes']] };
  const plain = scoreRound([task], [{ id: 't', answer: 'yes', ease: 6 }]);
  const expert = scoreRound([task], [{ id: 't', answer: 'yes', ease: 6, friction: [{ heuristic: 'H1', severity: 4, where: 'x', note: 'y' }] }]);
  assert.deepEqual(expert, plain);
});

test('a task ridden by several personas scores one row per rider, logged under each', () => {
  const task = { id: 't', persona: 'new', must: [['yes']] };
  const r = scoreRound([task], [{ id: 't', persona: 'beginner', answer: 'yes', ease: 7 }, { id: 't', persona: 'tech, averse', answer: 'no', ease: 2 }]);
  assert.deepEqual(r.rows.map((x) => [x.persona, x.pass]), [['beginner', true], ['tech-averse', false]]);
  assert.equal(r.successPct, 50);
});

test('heuristics read from any form a rider writes', () => {
  assert.equal(heuristicOf('H4'), 'H4 Consistency and standards');
  assert.equal(heuristicOf('10'), 'H10 Help and documentation');
  assert.equal(heuristicOf('recognition rather than recall'), 'H6 Recognition rather than recall');
  assert.equal(heuristicOf('Help users recognize errors'), 'H9 Help users recognize, diagnose, and recover from errors');
  assert.equal(heuristicOf('vibes'), 'H? unknown');
});

test('friction ranks by worst severity, then how many riders hit it, grouping the same spot loosely', () => {
  const answers = [
    { id: 'live-01', persona: 'beginner', friction: [{ heuristic: 'H2', severity: 2, where: 'Z5 label', note: 'jargon' }, { heuristic: 'H1', severity: 1, where: 'timer', note: 'which?' }] },
    { id: 'live-02', persona: 'older', friction: [{ heuristic: 'h2', severity: 3, where: 'z5  Label!', note: 'what is Z5' }] },
    { id: 'live-03', persona: 'pro', friction: [{ heuristic: 'H8', severity: 2, where: 'Watch line', note: 'noise' }] },
    { id: 'live-04', answer: 'no friction field' },
  ];
  const rows = aggregate(answers);
  assert.deepEqual(rows.map((r) => [r.heuristic.slice(0, 3), r.count, r.maxSeverity]), [['H2 ', 2, 3], ['H8 ', 1, 2], ['H1 ', 1, 1]]);
  assert.deepEqual(rows[0].tasks, ['live-01', 'live-02']);
  assert.deepEqual(rows[0].personas, ['beginner', 'older']);
  assert.equal(rows[0].meanSeverity, 2.5);
  assert.match(table(rows), /\| 1 \| H2 Match between system and the real world \| Z5 label \| 2 \| 3 ! \|/);
});

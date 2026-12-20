/**
 * The eval runner's own checks (tools/evals): fast, no replay sweep.
 * An eval that grades wrong is worse than none (docs/evals.md), so the
 * scoring, the judge agreement and the loop summary are pinned here.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rng, runCase, passHatK, gherkin } from '../tools/evals/core.mjs';
import { kappa, score } from '../tools/evals/judge.mjs';
import { summary } from '../tools/evals/run.mjs';
import { latestEvals } from '../tools/loop/loops.mjs';
import { history, readinessCases, difficultyCases } from '../tools/evals/coach.mjs';

test('seeded samples are the same every run', () => {
  const a = rng(7), b = rng(7);
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
  assert.deepEqual(history(1001).rows, history(1001).rows);
});

test('a regression case fails on one bad sample; a capability case reports its rate', () => {
  const c = (kind) => ({ id: 'X', area: 'x', kind, given: 'g', when: 'w', then: [{ it: 'even', check: (s) => s.v % 2 === 0 || `${s.v} is odd` }], samples: () => [{ v: 2 }, { v: 4 }, { v: 5, label: 'five' }] });
  const reg = runCase(c('regression'));
  assert.equal(reg.ok, false);
  assert.equal(reg.pass, 2);
  assert.deepEqual(reg.failures, ['five -> even: 5 is odd']);
  const cap = runCase(c('capability'));
  assert.equal(cap.ok, true);
  assert.equal(Math.round(cap.rate * 100), 67);
  assert.ok(cap.ci[0] < cap.rate && cap.ci[1] > cap.rate);
});

test('a regression case with no samples is not a pass', () => {
  assert.equal(runCase({ id: 'E', area: 'x', kind: 'regression', given: '', when: '', then: [], samples: () => [] }).ok, false);
});

test('a check that throws fails its sample instead of the run', () => {
  const r = runCase({ id: 'T', area: 'x', kind: 'capability', given: '', when: '', then: [{ it: 'no throw', check: () => { throw new Error('boom'); } }], samples: () => [{ label: 's' }] });
  assert.equal(r.pass, 0);
  assert.match(r.failures[0], /threw: boom/);
});

test('pass^k: 90% a try is 59% for five in a row (tau-bench)', () => {
  assert.equal(passHatK(0.9, 5), 0.59);
});

test('cases read as Given / When / Then', () => {
  assert.equal(gherkin({ id: 'V-1', kind: 'regression', given: 'a rider', when: 'they ride', then: ['a', 'b'] }), 'Scenario V-1 (regression)\n  Given a rider\n  When they ride\n  Then a\n  And b');
});

test("Cohen's kappa: full agreement 1, chance-level 0", () => {
  assert.equal(kappa([1, 0, 1, 0], [1, 0, 1, 0]), 1);
  assert.equal(kappa([1, 1, 0, 0], [1, 0, 1, 0]), 0);
});

test('judge scoring reads the first judge for rates and both for agreement', () => {
  const lines = [{ n: 1, text: 'a' }, { n: 2, text: 'b' }];
  const a = [{ n: 1, act: 1, number: 1, unit: 1, brief: 1, calm: 1 }, { n: 2, act: 0, number: 1, unit: 1, brief: 1, calm: 1 }];
  const b = [{ n: 1, act: 1, number: 1, unit: 1, brief: 1, calm: 1 }, { n: 2, act: 0, number: 1, unit: 1, brief: 0, calm: 1 }];
  const s = score(lines, [a, b]);
  const act = s.criteria.find((c) => c.id === 'act');
  assert.equal(act.rate, 0.5);
  assert.equal(act.kappa, 1);
  assert.deepEqual(act.bothFail, ['b']);
});

test('loop summary: regression share at 100%, capability means per area, latest row per case wins', () => {
  const rows = [
    { at: '1', id: 'R-1', area: 'readiness', kind: 'regression', n: 10, pass: 9, rate: 0.9 },
    { at: '2', id: 'R-1', area: 'readiness', kind: 'regression', n: 10, pass: 10, rate: 1 },
    { at: '2', id: 'V-3', area: 'voice', kind: 'capability', n: 10, pass: 8, rate: 0.8 },
    { at: '2', id: 'A-1', area: 'agents', kind: 'capability', n: 4, pass: 2, rate: 0.5 },
  ];
  assert.deepEqual(latestEvals(rows), { regression: 1, coach: 0.8, agents: 0.5 });
  assert.equal(latestEvals([]), null);
  assert.deepEqual(summary([]), { regression: null, coach: null, agents: null });
});

test('readiness and difficulty evals hold on a small sample', () => {
  for (const c of [...readinessCases(20), ...difficultyCases(40)]) assert.equal(runCase(c).ok, true, c.id);
});

test('bug museum: every fixed problem has a test that names it, so a fix cannot quietly come undone', async () => {
  const { readFileSync } = await import('node:fs');
  const { latest, named, museum } = await import('../tools/evals/museum.mjs');
  const rows = readFileSync(new URL('../metrics/findings.jsonl', import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const { execFileSync } = await import('node:child_process');
  const text = execFileSync('git', ['grep', '-h', '-o', '-E', '\\bF-[0-9]+\\b', '--', 'test'], { cwd: new URL('..', import.meta.url), maxBuffer: 16 << 20 }).toString();
  const m = museum(latest(rows), named(text));
  assert.deepEqual(m.unguarded.map((u) => u.id), [],
    'a finding marked fixed needs a test that names its id (title or comment). Name it in the test that guards it, or add {"id": "F-n", "guard": "none: why"} to metrics/findings.jsonl when no code can check it (docs/evals.md, bug museum)');
});

test('bug museum: merges a finding\'s rows, ranks the unguarded worst first, and lists exempt ones apart', async () => {
  const { latest, named, museum } = await import('../tools/evals/museum.mjs');
  const f = latest([
    { id: 'F-1', status: 'open', severity: 2 }, { id: 'F-1', status: 'fixed' },
    { id: 'F-2', status: 'fixed', severity: 3 }, { id: 'F-3', status: 'verified', severity: 1 },
    { id: 'F-4', status: 'fixed' }, { id: 'F-4', guard: 'none: process' }, { id: 'P-9', status: 'open' },
  ]);
  const m = museum(f, named('test("x (F-3)")'));
  assert.deepEqual(m.unguarded.map((u) => u.id), ['F-2', 'F-1']);
  assert.deepEqual(m.exempt.map((e) => e.id), ['F-4']);
  assert.equal(m.coverage, 1 / 3);
});

test('planted bugs: a plant applies only when its text matches exactly once, and finds the tests naming its finding', async () => {
  const { applyPlant, testsNaming } = await import('../tools/evals/plant.mjs');
  assert.equal(applyPlant('a b c', { find: 'b', replace: 'x' }), 'a x c');
  assert.equal(applyPlant('a b b', { find: 'b', replace: 'x' }), null, 'ambiguous: stale, never caught');
  assert.equal(applyPlant('a c', { find: 'b', replace: 'x' }), null, 'gone: stale');
  assert.ok(testsNaming('F-57').includes('test/evals-gate.test.js'));
});

test('planted bugs: every plant still finds its text and a test naming its finding', async () => {
  const { readFileSync } = await import('node:fs');
  const { applyPlant, testsNaming } = await import('../tools/evals/plant.mjs');
  const { plants } = JSON.parse(readFileSync(new URL('../tools/evals/plants.json', import.meta.url), 'utf8'));
  for (const p of plants) {
    assert.notEqual(applyPlant(readFileSync(new URL(`../${p.file}`, import.meta.url), 'utf8'), p), null, `${p.id}: its text moved; update the plant`);
    assert.ok(testsNaming(p.finding).length, `${p.id}: no test names ${p.finding}`);
  }
});

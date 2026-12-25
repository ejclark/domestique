/**
 * Job 2 of the lifting plan: "I feel great today." Does the coach name a big jump before it is taken, and keep quiet on an
 * ordinary day? The days are in test/strength/limits-cases.js, written before the rule.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPEAK, QUIET } from '../strength/limits-cases.js';
import { walk } from '../strength/limits-lifter.js';

for (const c of SPEAK) {
  test(`speaks up: ${c.name}`, async () => {
    const all = (await walk(c)).at(-1).said;
    const said = all.filter((x) => x.why !== 'more');
    assert.deepEqual(said.map((x) => x.why), Array(c.times ?? 1).fill(c.why));
    assert.ok(all.filter((x) => x.extra).length <= 1, 'two easy sets are offered once a workout at most');
    assert.ok(said.every((x) => x.to == null || !x.extra), 'and never inside the question about a weight');
    for (const x of said) assert.ok(x.line.split(' ').length <= 26, `short enough to hear: ${x.line}`);
  });
}

for (const c of QUIET) {
  test(`stays quiet: ${c.name}`, async () => {
    const days = await walk(c);
    const { said, opens, ended } = days.at(-1);
    assert.deepEqual(said.map((x) => x.line), []);
    c.days.forEach((d, i) => { if (d.quiet) assert.deepEqual(days[i].said, []); });
    for (const [ex, lb] of Object.entries(c.opens ?? {})) assert.equal(opens[ex], lb, `${ex} opens at`);
    for (const [ex, lb] of Object.entries(c.gets ?? {})) assert.equal(ended[ex], lb, `${ex} ends at what was asked for`);
  });
}

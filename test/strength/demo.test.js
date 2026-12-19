import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DemoDriver, DEMO_WORKOUT, DEMO_KIT } from '../../src/strength/demo.js';
import { summarize } from '../../src/strength/summary.js';
import { speechFor } from '../../src/strength/words.js';

function run() {
  const d = new DemoDriver(0);
  const evs = [];
  let t = 0;
  for (; t <= 120000 && !d.done; t += 250) for (const e of d.tick(t)) evs.push({ t, ...e });
  return { d, evs, t };
}

test('Show me runs a whole made-up workout by itself in about a minute (under 60 s)', () => {
  const { d, t } = run();
  assert.equal(d.done, true);
  assert.ok(t >= 40000 && t <= 60000, `took ${t} ms`);
  assert.equal(d.session.log.length, 4);
  assert.ok(d.session.log.every((l) => l.rir != null), 'every set checked in');
});

test('the demo shows every moment of the loop: set, rest, heads-up, ticks, go, last check-in, finish', () => {
  const kinds = new Set(run().evs.map((e) => e.type));
  for (const k of ['set-start', 'rest-start', 'heads-up', 'tick', 'go', 'rir-logged', 'ask-last', 'finished']) assert.ok(kinds.has(k), k);
});

test('the demo summary: the squat goes up next time, the row holds', () => {
  const { d } = run();
  const s = d.session;
  const sum = summarize(DEMO_WORKOUT, s.log, DEMO_KIT, { startedAt: s.startedAt, endedAt: s.endedAt, setsPlanned: 4 });
  assert.equal(sum.upCount, 1);
  assert.equal(sum.next[0].action, 'up');
  assert.equal(sum.next[1].action, 'hold');
});

test('every demo event the page hears has words or a sound', () => {
  for (const e of run().evs) if (e.type !== 'rir-logged') assert.ok(speechFor(e), e.type);
});

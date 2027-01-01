/**
 * Answer key for the voice director: pins every priority, quiet gap and
 * memory edge at both sides, so a planted off-by-one or swapped priority
 * fails a test. Each test is a rider-facing question about when the coach talks.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Director, speechMs, KINDS } from '../src/director.ts';

const rig = () => {
  let t = 0;
  const spoken = [];
  const d = new Director({ speak: (s) => spoken.push(s), chime: () => {}, now: () => t });
  return { d, spoken, at: (ms) => (t = ms) };
};

test('director key: speech length is 600 ms plus 360 ms a word', () => {
  assert.equal(speechMs('Go'), 960);
  assert.equal(speechMs('  one two   three '), 1680);
  assert.equal(speechMs(''), 600);
});

test('director key: the kinds keep their published priorities and gaps', () => {
  assert.deepEqual(KINDS, {
    choice: { p: 3, quiet: 0 },
    step: { p: 3, quiet: 0 },
    warn: { p: 2, quiet: 8000 },
    nudge: { p: 2, quiet: 15000 },
    info: { p: 1, quiet: 40000 },
    report: { p: 2, quiet: 8000 },
  });
});

for (const [kind, gap] of [['warn', 8000], ['nudge', 15000], ['report', 8000], ['info', 40000]] as const) {
  test(`director key: a ${kind} waits exactly ${gap / 1000} s after the last line`, () => {
    const { d, at } = rig();
    d.say('Go', 'step'); // ends at 960 ms
    at(gap - 1);
    assert.equal(d.say('Line A', kind), false);
    at(gap);
    assert.equal(d.say('Line A', kind), true);
  });
}

test('director key: steps and choices speak back to back, with no gap', () => {
  const { d, at } = rig();
  assert.equal(d.say('Go now', 'step'), true);
  at(10);
  assert.equal(d.say('Next step', 'step'), true); // a step cuts in on a step
  at(20);
  assert.equal(d.say('Feeling strong?', 'choice'), true);
});

test('director key: a warn cuts in on a status line but not on a nudge or a step', () => {
  const { d, at } = rig();
  at(50000);
  d.say('Status line that runs a while', 'info');
  at(50100);
  assert.equal(d.say('Ease off', 'warn'), true); // higher than info
  at(80000);
  d.say('Push a little more now', 'nudge');
  at(80100);
  assert.equal(d.say('Ease off again', 'warn'), false); // same priority, never cuts in
  at(120000);
  d.say('Go now please rider', 'step');
  at(120100);
  assert.equal(d.say('Ease off once more', 'warn'), false); // lower than a step
});

test('director key: a status line is busy until exactly its estimated end', () => {
  const { d, at } = rig();
  at(50000);
  d.say('Status', 'info'); // ends at 50960
  at(50959);
  assert.equal(d.say('Cut in', 'warn'), true); // still playing: warn outranks it
  const { d: d2, at: at2 } = rig();
  at2(50000);
  d2.say('Status', 'info');
  at2(50960); // finished: now the warn's 8 s gap applies
  assert.equal(d2.say('Cut in', 'warn'), false);
});

test('director key: the same line repeats only after exactly 30 s', () => {
  const { d, at } = rig();
  d.say('Go', 'step');
  at(29999);
  assert.equal(d.say('Go', 'step'), false);
  at(30000);
  assert.equal(d.say('Go', 'step'), true);
});

test('director key: it remembers the last 40 lines and forgets the 41st back', () => {
  const { d, at } = rig();
  for (let i = 0; i < 40; i++) {
    at(i * 10);
    d.say(`Line ${i}`, 'step');
  }
  at(500);
  assert.equal(d.say('Line 0', 'step'), false); // 40 kept: still remembered
  at(510);
  d.say('Line 40', 'step'); // 41st line pushes Line 0 out
  at(520);
  assert.equal(d.say('Line 0', 'step'), true);
});

test('director key: spokeWithin is strict at its edge', () => {
  const { d, at } = rig();
  at(1000);
  d.say('Go', 'step');
  at(6000);
  assert.equal(d.spokeWithin(5001), true);
  assert.equal(d.spokeWithin(5000), false);
});

test('director key: a report starts no quiet gap, so a nudge right after it still plays', () => {
  const { d, at } = rig();
  d.say('Halfway, 90 seconds left.', 'report'); // ends at 600 + 4 x 360 = 2,040 ms
  at(2040);
  assert.equal(d.say('Push above 212 watts.', 'nudge'), true);
  // while a report plays, an equal-priority line still waits its turn
  const r = rig();
  r.d.say('Halfway, 90 seconds left.', 'report');
  r.at(2039);
  assert.equal(r.d.say('Push above 212 watts.', 'nudge'), false);
});

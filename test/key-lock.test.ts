/**
 * Key lock (tools/key-lock/check.mts): every answer key in the frozen task
 * bank agrees with the screen it is graded against. A failure here means a
 * screen change made a key stale: fix the key in test/ux/tasks.json, log it
 * in docs/ux-keys-changelog.md, re-run. How: docs/key-lock.md.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check, checkTask, loadKnown, numbers, onScreen, sample } from '../tools/key-lock/check.mts';
import { promptFor } from '../tools/ux-eval/render.mts';

const bank = JSON.parse(readFileSync(new URL('./ux/tasks.json', import.meta.url), 'utf8'));

test('every answer key agrees with its screen (or is listed in known.json with a reason)', () => {
  // rendering the screens (~1 s, mostly live-12/13's simulated rides) is render.mts's cost; the lock itself is timed alone
  const prompts = new Map<unknown, string>(bank.tasks.map((t) => [t, promptFor(t, bank.personas)]));
  const t0 = performance.now();
  const known = loadKnown();
  const { stale, unused } = check(bank, (t) => prompts.get(t), known);
  const ms = performance.now() - t0;
  assert.deepEqual(stale.map((f) => `${f.id}: ${f.detail}`), [],
    'Stale answer key(s). Update the key in test/ux/tasks.json, log it with its reason in docs/ux-keys-changelog.md, re-run (docs/key-lock.md).');
  assert.deepEqual(unused, [], 'known.json lists findings that no longer occur: remove them from tools/key-lock/known.json');
  for (const [k, why] of Object.entries(known)) assert.ok(typeof why === 'string' && why.length > 15, `known.json "${k}" needs a reason`);
  assert.ok(ms < 250, `key lock took ${Math.round(ms)} ms`);
});

// A prompt in render.mts's shape around a screen and voice lines.
const prompt = (screen, heard = [], question = 'Quick: am I where I should be?') => [
  '# Task x', '', 'Who you are: a rider', 'Where you are: a ride.', '', 'What the phone screen shows:', '```', screen, '```',
  heard.length ? `What you just heard from the voice coach:\n${heard.map((h) => `- ${h}`).join('\n')}` : '', '', `Your question: ${question}`, '', 'Answer...',
].join('\n');
const ids = (task, p) => checkTask(task, p).map((f) => f.id);

test('round 3, live-06: a key pinning 186 W and 4 W more is stale on a screen showing 188 W, 2 W more', () => {
  const screen = 'Watch: Power under your band\nNext: Rest · 4 min at 80–110 W\nPOWER Z4 Threshold\n188 W ▲ 2 W more\n1 2 3 4 5 6 7\nHEART RATE Z5 Max\n[Effort control] −1%   target 190–210 W   +1%';
  const task = { id: 'live-06', key: 'Just under the band (186 W against 190–210 W): push about 4 W more; 30 s left.', must: [['under'], ['push', 'more'], ['4 ?w', '190', 'few watts']] };
  const p = prompt(`${screen}\ntarget Z4 · 0:30 left`, ['Push above 190 watts.']);
  assert.deepEqual(ids(task, p), ['live-06 key 186 W', 'live-06 key 4 W', 'live-06 must[2] 4 w']);
  // the same key with the screen's numbers is locked; "4 min" and the zone scale "1 2 3 4" are not 4 W
  assert.deepEqual(ids({ ...task, key: 'Just under (188 W against 190–210 W): push about 2 W more; 30 s left.', must: [['under'], ['push'], ['\\b2 ?w', '190']] }, p), []);
});

test('round 3, live-12: a pinned 189 W is stale when 189 is only a heart rate on screen', () => {
  const p = prompt('Interval 1 of 3 8:00 ✓ ON TARGET 188 W Z4 average · power in Z4 for 87% of it · best 5 s 203 W · heart rate 163 to 189');
  const task = { id: 'live-12', key: 'On target: averaged 189 W / power in Z4 for 85% of it.', must: [['on target'], ['189']] };
  assert.deepEqual(ids(task, p), ['live-12 key 189 W', 'live-12 key 85%', 'live-12 must[1] 189', 'live-12 must[1]']);
  assert.deepEqual(ids({ id: 'live-12', key: 'On target: averaged 188 W, Z4 for 87%.', must: [['on target'], ['188', '87 ?%']] }, p), []);
});

test('a word the key leans on that leaves the screen makes its group stale', () => {
  const task = { id: 'live-14', key: 'Raised 1% because the last interval was strong.', must: [['1 ?%'], ['strong', 'went well']] };
  assert.deepEqual(ids(task, prompt('Plan note: Strong interval: averaged 244 W, so targets go up 1%')), []);
  assert.deepEqual(ids(task, prompt('Plan note: averaged 244 W, so targets go up 1%')), ['live-14 must[1]']);
  // "low" inside "follow" is not the screen saying "low"
  assert.deepEqual(ids({ id: 'x', key: 'Low.', must: [['low']] }, prompt('follow power')), ['x must[0]']);
});

test('round 3, live-10: a key that fails its own must is flagged', () => {
  const task = { id: 'live-10', key: 'Power zone 5 (VO2 max), which is what this interval asks for.', must: [['z(one)? ?5'], ['yes', 'target']] };
  assert.deepEqual(ids(task, prompt('POWER Z5 VO2 max\ntarget Z5 · 2:00 left')), ['live-10 self']);
});

test('numbers: ranges share a unit, durations compare in seconds, labels give bare numbers a unit', () => {
  const s = numbers('target 190–210 W · 0:30 left\nheart rate 163 to 189\nFTP 200', { infer: true });
  const has = (raw, unit) => s.some((t) => t.raw === raw && t.unit === unit);
  assert.ok(has('190', 'W') && has('210 W', 'W') && has('163', 'bpm') && has('189', 'bpm') && has('200', 'W'));
  assert.ok(onScreen(numbers('30 s left')[0], s));
  assert.ok(onScreen(numbers('a minute 20 seconds; 1 minute 20 seconds')[1] ?? {}, numbers('1:20 left')));
  assert.ok(!onScreen(numbers('189 W')[0], s));
  assert.ok(onScreen(numbers('Z4')[0], numbers('POWER Z4 Threshold')) && !onScreen(numbers('Z5')[0], numbers('POWER Z4')));
});

test('sample: what a must alternative pins, for its numbers', () => {
  assert.equal(sample('4 ?w'), '4 w');
  assert.deepEqual(numbers(sample('(vo2|5 ?x ?3)[\\s\\S]{0,80}\\b47\\b')).map((t) => t.value), [47], 'a bounded gap pins no number');
  assert.equal(sample('\\b80 ?s'), '80 s');
  assert.equal(sample('(1|one|a) min\\w*,? (and )?(20|twenty)'), '1 min , 20');
  assert.equal(sample('212\\s*(w|watts|bpm)?\\s*(–|—|-|to|and)\\s*240'), '212 – 240');
  assert.deepEqual(numbers(sample('(1|one|a) min\\w*,? (and )?(20|twenty)')).map((t) => t.sec), [80]);
});

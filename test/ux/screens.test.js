/**
 * Screen states the eval renderer can build beyond a plain ride
 * (tools/ux-eval/screens.mjs): a sensor going silent, a linked partner,
 * a workout ridden another way, and past rides of any count and age.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { liveScreen, summaryScreen, historyScreen } from '../../tools/ux-eval/screens.mjs';

test('a sensor that goes silent shows as no signal and a blinking dot', () => {
  const hr = liveScreen({ plan: 'vo2', at: 700, drop: { hr: 650 } }).screen;
  assert.match(hr, /sensors: HR \(blinking amber\) PWR\n/);
  assert.match(hr, /no heart rate signal/);
  const pw = liveScreen({ plan: 'vo2', at: 700, drop: { power: 690 } }).screen;
  assert.match(pw, /sensors: HR PWR \(blinking amber\)\n/);
  assert.match(pw, /no power signal/);
  assert.match(pw, /no cadence reading/);
  assert.match(liveScreen({ plan: 'vo2', at: 700, drop: { hr: 800 } }).screen, /sensors: HR PWR\n/); // not yet
});

test('a partner shows in the group ride panel, and as signal lost once packets stop', () => {
  const s = liveScreen({ plan: 'vo2', at: 700, partner: true }).screen;
  assert.match(s, /\[Group ride panel\]\n\(screen reader only: Group ride riders: power as % of each rider's own FTP, heart rate as % of their own max\)/); // F-65: what the shares are of
  assert.doesNotMatch(s, /\[Group ride riders/, 'the aria-label is never shown as visible screen text (review 8104a0e)');
  assert.match(s, /Power %FTP   HR %max/);
  assert.match(s, /\nYou \d+% Z\d/);
  assert.match(s, /\nSam \d+% Z\d \((lime|amber)\) \d+ W/);
  assert.match(liveScreen({ plan: 'vo2', at: 700, partner: { name: 'Kit', lostAt: 680 } }).screen, /\nKit signal lost/);
  assert.doesNotMatch(liveScreen({ plan: 'vo2', at: 700 }).screen, /Group ride/);
});

test('the workout summary can be ridden with a fade or cut short', () => {
  const plain = summaryScreen({ ride: 'workout' }).screen;
  const cut = summaryScreen({ ride: 'workout', reps: 3 }).screen;
  assert.notEqual(cut, plain);
  assert.match(cut, /stopped after 3 of 5 planned intervals/); // F-4: the planned count, not "3 intervals" as if that were all
  const faded = summaryScreen({ ride: 'workout', fade: 0.1 }).screen;
  assert.match(faded, /of 5 intervals on target/);
  assert.doesNotMatch(faded, /5 of 5 intervals on target/);
});

test('past rides take a count and a gap; none shows the empty hint', () => {
  const base = historyScreen().screen;
  assert.equal(base.match(/\[button:/g).length, 4);
  const gap = historyScreen({ rides: 2, gapDays: 30 }).screen;
  assert.equal(gap.match(/\[button:/g).length, 2);
  const first = (screen) => screen.split('\n').find((l) => l.startsWith('[button:')); // under the fitness line (F-45)
  assert.notEqual(first(gap), first(base));
  assert.match(historyScreen({ rides: 0 }).screen, /Each ride lands here when you tap Save ride/);
});
